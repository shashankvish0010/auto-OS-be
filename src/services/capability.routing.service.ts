import { MCPToolRegistryService } from './mcp.registry.service';
import { VaultService } from './vault.service';
import { logger } from '../utils/logger';
import { 
  NATIVE_CAPABILITIES, 
  GENERIC_PUBLIC_TARGETS 
} from '../configs/capability.constants';

// --- TYPE DEFINITIONS ---

type ResolutionType = 'NATIVE' | 'MCP' | 'REST_API' | 'BROWSER' | 'REJECTED';

interface ToolBinding {
  type: Exclude<ResolutionType, 'REJECTED'>;
  capability: string;
  toolId?: string;
  resolutionReason: string;
  target?: string;
  action?: string;
}

interface RequiredUserInput {
  type: 'CREDENTIALS' | 'API_KEY' | 'MANUAL_ACTION';
  platform: string;
  reason: string;
}

interface CapabilityResolutionTrace {
  rawCapability: string;
  normalizedCapability: string;
  target: string;
  action: string;
  resolutionType: ResolutionType;
  resolutionReason: string;
  matchedToolId?: string;
}

interface CapabilityResolutionResult {
  isFeasible: boolean;
  boundTools: ToolBinding[];
  requiredUserInputs: RequiredUserInput[];
  missingCapabilities: string[];
  trace: CapabilityResolutionTrace[];
  reason?: string;
}

// --- CAPABILITY CLASSIFICATION SETS ---


// --- CAPABILITY PARSER ---

function normalizeCapability(capability: string): string {
  return capability.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

// Known action verbs for capability parsing — scanned first to resolve ambiguity.
// e.g. "generate_video" → action=generate, target=video (not action=video, target=generate).
const KNOWN_ACTIONS = new Set([
  'generate', 'search', 'read', 'write', 'scrape', 'skim', 'browse', 'perform',
  'extract', 'analyze', 'download', 'upload', 'post', 'send', 'create', 'delete',
  'login', 'fill', 'navigate', 'click', 'submit', 'fetch', 'monitor', 'check',
]);

function parseCapability(capability: string): { raw: string; normalized: string; target: string; action: string; parts: string[] } {
  const normalized = normalizeCapability(capability);
  const parts = normalized.split('_').filter(Boolean);

  if (parts.length === 0) {
    return { raw: capability, normalized, target: 'unknown', action: 'unknown', parts };
  }

  if (parts.length === 1) {
    return { raw: capability, normalized, target: 'unknown', action: parts[0], parts };
  }

  // First pass: scan for a known action verb
  for (let i = 0; i < parts.length; i++) {
    if (KNOWN_ACTIONS.has(parts[i])) {
      const action = parts[i];
      const target = [...parts.slice(0, i), ...parts.slice(i + 1)].join('_') || 'unknown';
      return { raw: capability, normalized, target, action, parts };
    }
  }

  // Fallback: last part is action, rest is target
  const action = parts[parts.length - 1];
  const target = parts.slice(0, parts.length - 1).join('_');

  return { raw: capability, normalized, target, action, parts };
}

// --- MAIN SERVICE ---

export class CapabilityRoutingService {
  /**
   * OS Kernel Dispatcher — v2.
   * For each capability, resolves a deterministic path:
   * NATIVE > MCP/REST_API > BROWSER > REJECTED
   *
   * Returns a full trace for debugging every resolution decision.
   */
  public static async resolveAgentCapabilities(
    tenantId: string,
    requiredCapabilities: string[],
  ): Promise<CapabilityResolutionResult> {
    logger.info(
      `Resolving capabilities for tenant=${tenantId} capabilities=[${requiredCapabilities.join(', ')}]`,
    );

    const boundTools: ToolBinding[] = [];
    const missingCapabilities: string[] = [];
    // Use a Map to deduplicate credential requests by platform
    const requiredUserInputsMap = new Map<string, RequiredUserInput>();
    const trace: CapabilityResolutionTrace[] = [];

    // Hoist the system browser tool lookup outside the per-capability loop
    // to avoid N redundant DB queries when resolving multiple capabilities.
    const systemBrowser = await MCPToolRegistryService.getOrCreateSystemBrowserTool(tenantId);

    const results = await Promise.all(requiredCapabilities.map(async (rawCapability) => {
      if (!rawCapability || !rawCapability.trim()) {
        return null;
      }

      const { raw, normalized, target, action } = parseCapability(rawCapability);

      // 1. NATIVE — LLM can handle this itself
      if (NATIVE_CAPABILITIES.has(normalized) || NATIVE_CAPABILITIES.has(action)) {
        return {
          binding: {
            type: 'NATIVE' as const,
            capability: normalized,
            resolutionReason: 'native_llm_capability',
            target,
            action,
          },
          trace: {
            rawCapability: raw,
            normalizedCapability: normalized,
            target,
            action,
            resolutionType: 'NATIVE' as const,
            resolutionReason: 'Matched native LLM capability — no external tool needed',
          }
        };
      }

      // 2. MCP / REST_API — Check registered tools in tenant registry
      const registeredTools = await MCPToolRegistryService.getToolsByCapability(tenantId, normalized);
      if (registeredTools.length > 0) {
        const bestTool = registeredTools.find((t) => t.type === 'MCP') ?? registeredTools[0];
        const toolType: 'MCP' | 'REST_API' = bestTool.type === 'MCP' ? 'MCP' : 'REST_API';

        return {
          binding: {
            type: toolType,
            capability: normalized,
            toolId: bestTool.id,
            resolutionReason: 'registered_tool_match',
            target,
            action,
          },
          trace: {
            rawCapability: raw,
            normalizedCapability: normalized,
            target,
            action,
            resolutionType: toolType,
            resolutionReason: 'Matched registered tool in tenant registry',
            matchedToolId: bestTool.id,
          }
        };
      }

      // 3. BROWSER — Automatic fallback for any non-native, non-MCP specific target
      // If we've reached this point, no native or MCP tool matched.
      // We now aggressively assume that if there's a target OR a common action, it's a Browser Task.
      const isGeneric = GENERIC_PUBLIC_TARGETS.has(target);
      const isCommonBrowserAction = ['skim', 'scrape', 'analyze', 'perform', 'search', 'browse', 'visit', 'click', 'type', 'extract'].includes(action);

      if (target !== 'unknown' || isCommonBrowserAction || isGeneric) {
        let inputRequirement = null;

        // If it's a specific (non-generic) platform, we might need credentials
        if (target !== 'unknown' && !isGeneric) {
            const existingCred = await VaultService.getDecryptedCredential({ tenantId }, target.toUpperCase());
            if (!existingCred) {
                inputRequirement = {
                    platform: target,
                    input: {
                        type: 'CREDENTIALS' as const,
                        platform: target.toUpperCase(),
                        reason: `Action '${action}' on ${target.toUpperCase()} requires an authenticated session. No credential found in Vault.`,
                    }
                };
            }
        }

        return {
          binding: {
            type: 'BROWSER' as const,
            capability: normalized,
            toolId: systemBrowser.id,
            resolutionReason: isGeneric ? `public_browser_fallback_for_${action}` : `autonomous_browser_fallback_for_${target}`,
            target,
            action,
          },
          trace: {
            rawCapability: raw,
            normalizedCapability: normalized,
            target,
            action,
            resolutionType: 'BROWSER' as const,
            resolutionReason: isGeneric 
                ? `Generic target/action detected. Using public browser fallback.` 
                : `No native/MCP tool found for ${target}. Defaulting to autonomous browser agent.`,
            matchedToolId: systemBrowser.id
          },
          inputRequirement
        };
      }

      // 4. REJECTED — Truly cannot fulfill this capability
      return {
        missing: normalized,
        trace: {
          rawCapability: raw,
          normalizedCapability: normalized,
          target,
          action,
          resolutionType: 'REJECTED' as const,
          resolutionReason:
            'Not a native capability, no registered tool exists, and no browser fallback rule matched this action type',
        }
      };
    }));

    for (const res of results) {
       if (!res) continue;
       if (res.binding) boundTools.push(res.binding);
       if (res.trace) trace.push(res.trace);
       if (res.missing) missingCapabilities.push(res.missing);
       if (res.inputRequirement) {
          requiredUserInputsMap.set(res.inputRequirement.platform, res.inputRequirement.input);
       }
    }

    // Log the full trace for debugging
    logger.info('Capability resolution complete', {
      isFeasible: missingCapabilities.length === 0,
      missingCapabilities,
      trace,
    });

    const requiredUserInputs = Array.from(requiredUserInputsMap.values());

    if (missingCapabilities.length > 0) {
      return {
        isFeasible: false,
        boundTools,
        requiredUserInputs,
        missingCapabilities,
        trace,
        reason: `OS Rejected Draft. Unsupported capabilities with no fallback: ${missingCapabilities.join(', ')}`,
      };
    }

    return {
      isFeasible: true,
      boundTools,
      requiredUserInputs,
      missingCapabilities: [],
      trace,
    };
  }
}
