import { z } from 'zod';
import { StructuredLLMService } from './llm.service';
import { logger } from '../utils/logger';
import { VaultService } from './vault.service';
import {
  GENERIC_PUBLIC_TARGETS,
  PLATFORM_PARENT_MAP
} from '../configs/capability.constants';
import { TenantService } from './tenant.service';
import { MCPToolRegistryService } from './mcp.registry.service';
import { aiProvider } from '../configs';

const prisma = VaultService.getPrisma();

interface ConfirmDraftPayload {
  tenantId: string;
  draftName: string;
  reactFlowNodes: any[];
  reactFlowEdges: any[];
}

// Schema for structured platform extraction
const PlatformExtractionSchema = z.object({
  platforms: z.array(z.string()).describe("List of specific platform names or domains mentioned in the workflow (e.g. 'google_docs', 'reddit', 'sorcerytcg.com').")
});

export class AgentGenerationService {
  /**
   * After a user confirms the ReactFlow UI draft, this service locks it structurally
   * into the Database and generates the deterministic Version schemas required to run.
   */
  public static async commitDraftToWorkflowVersion(payload: ConfirmDraftPayload) {
    logger.info(`Committing Confirmed Draft to DB for tenant ${payload.tenantId}`);

    // 1. Ensure the tenant exists first (Auto-provision for Dev)
    await TenantService.ensureTenantExists(payload.tenantId);

    // 2. Create or Update the canonical OS Workflow definition
    const workflow = await prisma.workflow.upsert({
      where: {
        tenantId_name: {
          tenantId: payload.tenantId,
          name: payload.draftName
        }
      },
      update: {
        updatedAt: new Date(),
        versions: {
          deleteMany: {}
        }
      },
      create: {
        tenantId: payload.tenantId,
        name: payload.draftName,
        description: `Draft committed via ReactFlow UI`
      }
    });

    // 3. Initialize the fresh Version Object
    const workflowVersion = await prisma.workflowVersion.create({
      data: {
        workflowId: workflow.id,
        version: 1,
        status: 'VERIFIED'
      }
    });

    const versionId = workflowVersion.id;

    // 4. Pre-create all tools referenced in the workflow to avoid foreign key constraint violations
    logger.info(`Ensuring all tools exist for workflow ${workflow.id}`);
    const allToolIds = new Set<string>();
    for (const node of payload.reactFlowNodes) {
      if (node.data.tools) {
        for (const tool of node.data.tools) {
          if (tool.toolId) {
            allToolIds.add(tool.toolId);
          }
        }
      }
    }

    // Ensure system browser tool exists (it should already be created by capability routing)
    await MCPToolRegistryService.getOrCreateSystemBrowserTool(payload.tenantId);

    // Verify all tool IDs exist in the database
    for (const toolId of allToolIds) {
      const existingTool = await prisma.toolRegistry.findUnique({
        where: { id: toolId }
      });
      if (!existingTool) {
        logger.error(`Tool ${toolId} referenced in workflow but does not exist in database`);
        throw new Error(`Referenced tool ${toolId} does not exist. Please re-run capability analysis.`);
      }
    }

    const AIZEN_HARD_CONSTRAINTS = [
      "DO NOT ask for user input, passwords, or data manual entry. This is not possible in this OS environment.",
      "If a URL 404s or a tool fails with a 500 error, you MUST autonomously recover by using the Browser to search for the correct page or navigate via menus.",
      "If you cannot achieve the goal after all fallbacks (Search, Menu Navigation), report a FAILED status to the OS Kernel with the error reason, but never ask the user for data during execution.",
      "You are ONE node in a multi-agent workflow pipeline. ONLY execute the tasks described in YOUR instructions above. Do NOT navigate to URLs, scrape pages, or perform actions that belong to other agents in the workflow — even if the overall workflow objective mentions them."
    ];

    // 5. Save Each node as a strict Agent constraint in parallel
    await Promise.all(payload.reactFlowNodes.map(async (node, index) => {
      const instructions = node.data.instructions || "";
      const userConstraints = (node.data.constraints || []).map((c: string) => `- ${c}`);
      const combinedConstraints = [...AIZEN_HARD_CONSTRAINTS.map(c => `- ${c}`), ...userConstraints].join("\n");
      
      const refinedPrompt = `
# ROLE
${node.data.name} (${node.data.role})

# INSTRUCTIONS
${instructions}

# NEGATIVE CONSTRAINTS (FORBIDDEN ACTIONS)
${combinedConstraints}
      `.trim();

      const agent: any = await prisma.agent.create({
        data: {
          workflowVersionId: versionId,
          name: node.data.name,
          role: 'EXECUTION_NODE',
          versions: {
            create: [{
              version: 1,
              systemPrompt: refinedPrompt,
              llmModel: aiProvider.modelName,
              inputZodSchema: node.data.inputSchema || { type: "object", properties: { request: { type: "string" } } },
              outputZodSchema: node.data.outputSchema || { type: "object", properties: { response: { type: "string" } } },
              constraints: node.data.constraints || [],
              inputDependencies: node.data.inputDependencies || []
            }]
          }
        },
        include: { versions: true }
      });

      const agentVersionId = agent.versions && agent.versions[0] ? agent.versions[0].id : null;
      if (!agentVersionId) {
        throw new Error(`Failed to initialize AgentVersion for ${node.data.name}`);
      }

      const toolPromises = (node.data.tools || []).map((tool: any) => {
        if (tool.toolId) {
          return prisma.toolPermission.create({
            data: {
              agentVersionId,
              toolId: tool.toolId,
              allowedActions: ["execute"]
            }
          });
        }
        return Promise.resolve();
      });

      await Promise.all(toolPromises);

      const relatedEdges = payload.reactFlowEdges.filter(e => e.source === node.id);

      await prisma.workflowStep.create({
        data: {
          workflowVersionId: versionId,
          agentId: agent.id,
          stepOrder: index,
          conditionJson: {
            edges: relatedEdges,
            originalId: node.id,
            instructions: node.data.instructions
          } as any
        }
      });
    }));

    logger.info(`Successfully committed Workflow ${workflow.id} Structure`);

    // 4. Post-Commit Intelligent Credential Analysis
    const rawPlatformList = await this.extractRequiredPlatforms(payload.reactFlowNodes);

    // Normalize sub-platforms to parents (e.g. google_drive -> GOOGLE)
    const normalizedPlatforms = new Set<string>();
    for (const raw of rawPlatformList) {
      normalizedPlatforms.add(this.normalizeToParentPlatform(raw));
    }

    const platformList = Array.from(normalizedPlatforms);
    logger.info(`LLM identified Access Manifest (Normalized): ${platformList.join(', ')}`);

    const credsResults = await Promise.all(platformList.map(async (platform: string) => {
      const platformKey = platform.toLowerCase();
      const isGeneric = GENERIC_PUBLIC_TARGETS.has(platformKey);
      
      // Filter out internal system names and metagame terms
      if (isGeneric) return null;

      const parentPlatform = this.normalizeToParentPlatform(platform);
      
      const existingCred = await VaultService.getDecryptedCredential(
        { tenantId: payload.tenantId },
        parentPlatform.toUpperCase()
      );
      
      if (!existingCred) return parentPlatform.toUpperCase();
      return null;
    }));

    const credsNeeded = credsResults.filter((p: string | null): p is string => p !== null);

    return {
      success: true,
      workflowId: workflow.id,
      versionId: versionId,
      credsNeeded
    };
  }

  /**
   * Normalizes a platform string to its canonical parent (e.g. google_drive -> GOOGLE).
   */
  private static normalizeToParentPlatform(raw: string): string {
    const key = raw.toLowerCase().replace(/[\s-]+/g, '_');

    // 1. Check explicit map
    if (PLATFORM_PARENT_MAP[key]) return PLATFORM_PARENT_MAP[key];

    // 2. Check general prefixes
    if (key.startsWith('google_')) return 'GOOGLE';
    if (key.startsWith('meta_')) return 'META';

    return key.toUpperCase();
  }

  /**
   * Uses LLM to intelligently extract required platforms/domains from the workflow graph.
   * This is much more robust than regex as it understands context.
   */
  private static async extractRequiredPlatforms(nodes: any[]): Promise<string[]> {
    try {
      const context = nodes.map(n => `- Agent: ${n.data.name}\n  Instructions: ${n.data.instructions}`).join('\n\n');

      const systemPrompt = `
        You are the OS Kernel Security Analyzer.
        Your task is to identify specific websites, social media platforms, or external services that these agents need to access.
        
        RULES:
        1. Extract the most specific target possible (e.g. 'google_docs', 'reddit', 'linkedin', 'github').
        2. IGNORE generic technical terms like "metadata", "metagame", "text", "web", or "site".
        3. IGNORE domain names that are purely informational (e.g. 'sorcerytcg.com', 'reddit.com/r/...') unless you explicitly need a login.
        4. BE DISCRIMINATING: "meta" should only be extracted if it refers to the company Meta/Facebook, NOT if it refers to "metagame" or "metadata".
        5. Internal OS components like "media_manager_ingest" should be ignored.
        
        Return a clean, deduplicated list of lowercase platform identifiers or domain names.
      `;

      const result = await StructuredLLMService.call(
        [
          ["system", systemPrompt],
          ["user", `Analyze this workflow graph and extract required access platforms:\n\n${context}`]
        ],
        PlatformExtractionSchema,
        { modelName: "gpt-5.2", temperature: 0 }
      );

      return result.platforms;
    } catch (error) {
      logger.error("Failed to extract platforms with LLM, falling back to empty manifest", error);
      return [];
    }
  }
}
