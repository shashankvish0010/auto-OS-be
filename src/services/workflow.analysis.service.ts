import { z } from 'zod';
import { StructuredLLMService } from './llm.service';
import { CapabilityRoutingService } from './capability.routing.service';
import { MCPToolRegistryService } from './mcp.registry.service';
import { TenantService } from './tenant.service';
import { logger } from '../utils/logger';

// --- OUTPUT SCHEMA ---
// This schema rigidly enforces the exact output structure we need from the LLM
// to translate raw prompts into ReactFlow-compatible graphs.
const DraftNodeSchema = z.object({
  id: z.string(),
  name: z.string(),
  agentRole: z.string().describe("The high-level persona e.g. 'Reddit Analyst' or 'SEO Writer'"),
  instructions: z.string().describe("Detailed, atomic step-by-step instructions for the agent to follow."),
  constraints: z.array(z.string()).describe("Negative constraints: what the agent is FORBIDDEN from doing (e.g. 'Do not spend more than 5 minutes on one page')."),
  inputDependencies: z.array(z.string()).describe("List of data requirements from previous nodes (e.g. 'needs_url_from_step_1')."),
  requiredCapabilities: z.array(z.string()).describe("Generic OS-level tool tags e.g., 'web_search', 'db_read'"),
  reactFlowPosition: z.object({ x: z.number(), y: z.number() }).nullable(),
});

const DraftEdgeSchema = z.object({
  sourceNodeId: z.string(),
  targetNodeId: z.string(),
  conditionLabel: z.string().nullable().describe("e.g. 'If failed', 'On success'"),
});

const DraftingOutputSchema = z.object({
  nodes: z.array(DraftNodeSchema),
  edges: z.array(DraftEdgeSchema),
  isPossible: z.boolean().describe("Whether this prompt can logically be executed by a computer."),
  feasibilityWarnings: z.array(z.string()).describe("Risks or missing inputs identified in the prompt."),
});

type RawDraft = z.infer<typeof DraftingOutputSchema>;

export class WorkflowAnalysisService {
  /**
   * Generates a structural Draft for a user's abstract objective.
   */
  public static async draftWorkflowFromPrompt(tenantId: string, prompt: string) {
    logger.info(`Drafting Workflow for Tenant ${tenantId} and Prompt: "${prompt}"`);

    // 0. Ensure the tenant exists (Auto-provisioning for Dev)
    await TenantService.ensureTenantExists(tenantId);

    // 1. Fetch the 'Live OS Manual' for this tenant from the DB
    const registeredCaps = await MCPToolRegistryService.getTenantCapabilities(tenantId);

    // 2. Ask LLM to extract the structure
    // We use StructuredLLMService for robust drafting

    // The manual tells the AI what is currently 'plugged in' to the OS
    const capabilityManual = registeredCaps.length > 0
      ? registeredCaps.map((tag: string) => `- ${tag}`).join('\n')
      : "No specialized plugins registered for this tenant yet.";

    const systemInstruction = `
      You are the Master Claude-Agent OS Planner.
      Convert the user's objective into a strict multi-agent directed graph.
      Break complex objectives into atomic specific agent nodes.

      // --- THE AIZEN OS DRAFTING LAWS ---
      1. LAW OF ASSET DURABILITY: Raw external URLs (images/videos) rot. For any workflow involving product images or media, you MUST insert a node with the 'media_ingest' capability before the content can be used in a final output.
      2. LAW OF ATOMIC MULTI-EXECUTION: Never clump multiple goals (e.g., "Write 3 articles") into one node. Create a separate node for each item (Article 1, Article 2, etc.) to ensure context integrity and parallelization.
      3. LAW OF BROWSER FIRST: Any platform reachable via a web browser (including AI tools, social platforms, creative platforms, SaaS dashboards) MUST use browser capabilities (target_perform, target_scrape, etc.). Only flag as missing if a platform has NO web UI whatsoever.

      // --- LIVE OS CAPABILITY MANUAL (FROM DB) ---
      // These are optimized tools currently plugged into the system. IF ONE MATCHES, YOU MUST USE IT.
      ${capabilityManual}

      // --- NATIVE & BROWSER FALLBACKS ---
      // If no specialized tool from the manual above matches, use these patterns:
      // Native Skills (LLM based): text_generate, text_analyze, reasoning, summarize, translate, edit, write, modify, search.
      
      // Browser Skills (Granular Actions):
      // - target_skim: Quick read of titles, head info. Low complexity.
      // - target_scrape: Detailed extraction of all text/data. High complexity.
      // - target_analyze: Passive visual analysis (e.g. "What does this bio say?").
      // - target_perform: ACTIVE action (e.g. post, comment, upload). HIGH RISK.
      
      // --- IMPORTANT --- 
      // Replace 'target' with the actual platform name (e.g., 'reddit_skim', 'linkedin_scrape').
      // If a platform is a 'Final Boss' UI (Google Docs), you ARE FORBIDDEN from using 'google_docs_perform'. Use specialized tools or flag as missing.

      For 'instructions', be extremely specific. Include constraints like word counts, formatting rules, or filtering logic.
      If the task is logically possible for a human with a browser, it is possible for the OS. Set isPossible to true unless it requires physical world intervention.
    `;

    const generatedDraft = await StructuredLLMService.call(
      [
        ["system", systemInstruction],
        ["user", prompt]
      ],
      DraftingOutputSchema,
      { modelName: "gpt-5.2", temperature: 0.1 }
    );

    // 2. Pre-Flight Capability Verification (Kernel Binding)
    // We resolve all nodes in parallel using Promise.all to improve throughput.
    const boundedResults = await Promise.all(generatedDraft.nodes.map(async (node) => {
      // Strip any LLM meta-tokens (e.g. "REQUIRED_INPUT:API_CREDENTIALS") that are
      // not real capability tags — they would be misrouted by the capability resolver.
      const cleanCapabilities = node.requiredCapabilities.filter(
        (c: string) => !c.toUpperCase().startsWith('REQUIRED_INPUT')
      );

      const result = await CapabilityRoutingService.resolveAgentCapabilities(
        tenantId,
        cleanCapabilities
      );

      return {
        node,
        result
      };
    }));

    const boundedNodes = [];
    const globalWarnings = [...generatedDraft.feasibilityWarnings];
    // Capability router is authoritative — never let LLM's isPossible block a draft
    // when every capability has successfully resolved to a bound tool.
    let allCapabilitiesBound = true;
    const missingInputs: any[] = [];

    for (const { node, result } of boundedResults) {
      if (!result.isFeasible) {
        allCapabilitiesBound = false;
        globalWarnings.push(`Agent '${node.name}' relies on missing tools: ${result.reason}`);
      }

      if (result.requiredUserInputs && result.requiredUserInputs.length > 0) {
        missingInputs.push(...result.requiredUserInputs.map((input: any) => ({
          agentName: node.name,
          ...input
        })));
      }

      boundedNodes.push({
        ...node,
        boundTools: result.boundTools || []
      });
    }

    // 3. Status Decision: capability router is authoritative.
    // If all capabilities resolved (even via browser fallback), the draft is valid.
    // Missing credentials are a "Setup" concern, not a rejection.
    const finalStatus = allCapabilitiesBound ? 'DRAFTED' : 'REJECTED_OS_LIMITS';

    if (finalStatus === 'DRAFTED' && missingInputs.length > 0) {
      logger.info(`Draft generated with missing credentials for platforms: ${missingInputs.map((i: any) => i.platform).join(', ')}`);
    }

    // 4. Format into a Front-end / ReactFlow ready schema
    return {
      status: finalStatus,
      nodes: boundedNodes.map(n => ({
        id: n.id,
        type: 'agentNode', // ReactFlow component mapping
        position: n.reactFlowPosition || { x: 0, y: 0 },
        data: {
          name: n.name,
          role: n.agentRole,
          instructions: n.instructions,
          tools: n.boundTools
        }
      })),
      edges: generatedDraft.edges.map(e => ({
        id: `edge-${e.sourceNodeId}-${e.targetNodeId}`,
        source: e.sourceNodeId,
        target: e.targetNodeId,
        label: e.conditionLabel
      })),
      feasibilityNotes: {
        isPossible: allCapabilitiesBound,
        warnings: globalWarnings,
        requiredInputs: missingInputs
      }
    };
  }
}
