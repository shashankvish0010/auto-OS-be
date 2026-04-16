import { ChatOpenAI } from "@langchain/openai";
import { ChatAnthropic } from "@langchain/anthropic";
import { SystemMessage, HumanMessage } from "@langchain/core/messages";
import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { logger } from "../utils/logger";
import { BrowserRuntimeService } from "./browser.runtime.service";
import { VaultService } from "./vault.service";
import { ExecutionToolService } from "./execution.tool.service";
import { StagehandToolService } from "./stagehand.tool.service";
import { MinimaxService } from "./minimax.service";
import { OSKernelState, WorkflowNodeResult } from "../types/workflow.types";
import { Agent, AgentVersion, ToolPermission, ToolRegistry } from "@prisma/client";

/**
 * PRODUCTION-GRADE EXECUTION SERVICE
 * Handles the modular execution of Aizen-OS nodes (Browsing, Protocol, Reasoning).
 */
export class ExecutionService {

  // ---------------------------------------------------------------------------
  // Shared helpers — extracted to eliminate triplication across execute* methods
  // ---------------------------------------------------------------------------

  private static buildLlm(modelName: string, temperature: number = 0): ChatOpenAI | ChatAnthropic {
    // Route to provider based on model name prefix
    if (modelName.startsWith('anthropic/') || modelName.includes('claude')) {
      const claudeModel = modelName.startsWith('anthropic/') ? modelName.slice('anthropic/'.length) : modelName;
      return new ChatAnthropic({ model: claudeModel, temperature, apiKey: process.env.ANTHROPIC_API_KEY });
    }
    // Normalize any unrecognized OpenAI model name to a reliable default
    const resolvedModel = modelName.includes('gpt') || modelName.includes('o1') || modelName.includes('o3') || modelName.includes('o4')
      ? modelName
      : 'gpt-5.2';
    return new ChatOpenAI({ modelName: resolvedModel, temperature, apiKey: process.env.OPENAI_API_KEY });
  }

  private static async buildSystemPrompt(
    state: OSKernelState,
    agentVer: AgentVersion & { agent: Agent; permissions: (ToolPermission & { tool: ToolRegistry })[] }
  ): Promise<string> {
    const vaultStatusPrompt = await this.buildVaultStatusPrompt(state.tenantId, agentVer.permissions);
    const kernelProtocol = this.buildKernelProtocol();
    const memoryPrompt = this.buildMemoryPrompt(state.nodeOutputs);

    // High Speed Browser Protocol (TIP 5/6/10)
    const browserProtocol = `
# HIGH-SPEED BROWSER PROTOCOL
For sub-second performance, use the following "Hybrid" pattern:
1.  **Map**: On a new page, call 'observe' once to find the CSS selectors of the elements you need.
2.  **Fast-Act**: Use those hard selectors in the 'act' tool's "selector" field. This executes instantly via Playwright, bypassing expensive LLM reasoning.
    - Example: act({ "instruction": "Click Login", "selector": "#login-btn" })
    - Example: act({ "instruction": "Type 'jdoe' in user field", "selector": "input[name='q']" })
3.  **Cross-Frame Navigation**: If an element is inside an iframe, use the "hop" syntax ( '>>' ).
    - Example: "iframe#payment >> input#card-number"
4.  **Scroll**: Use 'scroll_to_bottom' for pages with infinite loading (like Pinterest/Higgsfield).
5.  **Wait**: Use 'wait_for_element' with a selector for async generative tasks (video/image generation).
    `;

    // MOVE Global Prompt to the System Message as historical context only
    const contextPrompt = `
# WORKFLOW CONTEXT (READ-ONLY)
The overall objective is: ${state.globalPrompt}
Your node is one part of this workflow. Only use this for background info, not as your mission.
    `;

    return `${agentVer.systemPrompt}${vaultStatusPrompt}\n${contextPrompt}\n${browserProtocol}\n${kernelProtocol}${memoryPrompt}`;
  }

  private static buildUserMessage(globalPrompt: string, agentInstructions?: string): string {
    if (agentInstructions) {
      return [
        '# YOUR CURRENT MISSION:',
        'Execute ONLY this specific sub-task. Do NOT deviate to other stages of the workflow.',
        '',
        agentInstructions,
      ].join('\n');
    }
    return `Execute your assigned sub-task now. Objective: ${globalPrompt}`;
  }

  private static autoDetectPlatforms(text: string): string[] {
    const platforms = [
      'PINTEREST', 'LINKEDIN', 'REDDIT', 'GOOGLE', 'GITHUB', 'HIGGSFIELD', 'SHOPIFY', 
      'INSTAGRAM', 'FACEBOOK', 'TWITTER', 'X', 'YOUTUBE', 'TIKTOK'
    ];
    return platforms.filter(p => text.toUpperCase().includes(p));
  }

  // ---------------------------------------------------------------------------

  /**
   * Executes a Browser-Bound step using Stagehand.
   */
  public static async executeBrowserStep(
    state: OSKernelState,
    agentVer: AgentVersion & { agent: Agent, permissions: (ToolPermission & { tool: ToolRegistry })[] },
    browserPermission: ToolPermission & { tool: ToolRegistry },
    tools: any[],
    subTask?: string
  ): Promise<WorkflowNodeResult> {
    let stagehand: any = null;
    let lockReleaser: (() => void) | null = null;
    try {
      const { stagehand: runtime, sessionId, contextId, releaseLock } = await BrowserRuntimeService.acquireRuntime(
        state.tenantId,
        undefined,
        agentVer.llmModel
      );
      stagehand = runtime;
      lockReleaser = releaseLock;

      // 1. Resolve Credentials (Explicit Tool + Auto-Detected Platforms)
      let stepVariables: Record<string, any> = {};
      
      // Auto-detect platforms from instructions to pre-fetch credentials
      const platformsToFetch = this.autoDetectPlatforms(`${agentVer.systemPrompt} ${subTask || ''}`);
      const toolName = browserPermission.tool.name.toUpperCase();
      if (!platformsToFetch.includes(toolName)) platformsToFetch.push(toolName);

      for (const platform of platformsToFetch) {
        const decryptedValue = await VaultService.getDecryptedCredential(
          { tenantId: state.tenantId },
          platform
        );
        if (decryptedValue) {
          logger.info(`[OS Kernel] Auto-injected credentials for platform: ${platform}`);
          try {
            const creds = JSON.parse(decryptedValue);
            stepVariables = {
              ...stepVariables,
              [`${platform.toLowerCase()}_username`]: creds.username || creds.email || creds.user || creds.login,
              [`${platform.toLowerCase()}_password`]: creds.password || creds.pass || creds.secret,
              // Legacy compatibility if it's the primary tool
              ...(platform === toolName && {
                username: creds.username || creds.email || creds.user || creds.login,
                password: creds.password || creds.pass || creds.secret
              })
            };
          } catch {
            stepVariables[platform.toLowerCase()] = decryptedValue;
          }
        }
      }

      // 2. Build Toolkit & Agent
      const browserToolkit = await StagehandToolService.getToolkit(stagehand, stepVariables, state.tenantId);
      const llm = this.buildLlm(agentVer.llmModel);
      const agent = createReactAgent({ llm: llm as any, tools: [...browserToolkit.tools, ...tools] });

      // 3. Invoke Agent — browser tasks run until the agent completes
      const systemPrompt = await this.buildSystemPrompt(state, agentVer);
      const userMessage = this.buildUserMessage(state.globalPrompt, subTask); 
      logger.info(`[OS Kernel Browser] Agent ${agentVer.agent.name} starting: ${subTask ? subTask.slice(0, 100) : 'Global Goal'}...`);
      
      const agentResult = await agent.invoke({
        messages: [
          new SystemMessage(systemPrompt),
          new HumanMessage(userMessage)
        ]
      }, { recursionLimit: 25 }); // Robust limit for complex browser tasks/retries

      const resultText = agentResult.messages[agentResult.messages.length - 1].content as string;
      const status = this.detectStatus(resultText);

      return {
        status,
        result: resultText,
        metadata: { agentModel: agentVer.llmModel, browserSessionId: sessionId, browserContextId: contextId }
      };

    } finally {
      await BrowserRuntimeService.releaseRuntime(stagehand);
      if (lockReleaser) lockReleaser();
    }
  }

  /**
   * Executes a Native Protocol step (MCP).
   */
  public static async executeNativeStep(
    state: OSKernelState,
    agentVer: AgentVersion & { agent: Agent, permissions: (ToolPermission & { tool: ToolRegistry })[] },
    tools: any[],
    subTask?: string
  ): Promise<WorkflowNodeResult> {
    const llm = this.buildLlm(agentVer.llmModel);
    const agent = createReactAgent({ llm: llm as any, tools });

    const systemPrompt = await this.buildSystemPrompt(state, agentVer);
    const userMessage = this.buildUserMessage(state.globalPrompt, subTask);
    logger.info(`[OS Kernel Native] Agent ${agentVer.agent.name} starting: ${subTask ? subTask.slice(0, 100) : 'Global Goal'}...`);
    const agentResult = await agent.invoke({
      messages: [
        new SystemMessage(systemPrompt),
        new HumanMessage(userMessage)
      ]
    });

    const resultText = agentResult.messages[agentResult.messages.length - 1].content as string;
    const status = this.detectStatus(resultText);

    return {
      status,
      result: resultText,
      metadata: { agentModel: agentVer.llmModel }
    };
  }

  /**
   * Executes a Pure Reasoning step.
   */
  public static async executeReasoningStep(
    state: OSKernelState,
    agentVer: AgentVersion & { agent: Agent, permissions: (ToolPermission & { tool: ToolRegistry })[] },
    subTask?: string
  ): Promise<WorkflowNodeResult> {
    const modelName = agentVer.llmModel;
    let resultText = "";

    const systemPrompt = await this.buildSystemPrompt(state, agentVer);
    const userMessage = this.buildUserMessage(state.globalPrompt, subTask);
    logger.info(`[OS Kernel Reasoning] Agent ${agentVer.agent.name} starting: ${subTask ? subTask.slice(0, 100) : 'Global Goal'}...`);

    if (modelName.toLowerCase().startsWith("minimax")) {
      resultText = await MinimaxService.executeCompletion({
        model: modelName,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage }
        ]
      });
    } else {
      const llm = this.buildLlm(modelName, 0.1);
      const response = await llm.invoke([
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage }
      ]);
      resultText = response.content as string;
    }

    const status = this.detectStatus(resultText);

    return {
      status,
      result: resultText,
      metadata: { agentModel: modelName }
    };
  }

  private static async buildVaultStatusPrompt(tenantId: string, permissions: (ToolPermission & { tool: ToolRegistry })[]): Promise<string> {
    try {
      const platformChecks = await Promise.all(
        permissions.map(async (p) => {
          const platform = p.tool.name.toUpperCase();
          const cred = await VaultService.getDecryptedCredential({ tenantId }, platform);
          return `${platform}: ${cred ? "VERIFIED" : "MISSING"}`;
        })
      );

      if (platformChecks.length > 0) {
        return `\n\n# AIZEN VAULT STATUS:\n${platformChecks.join("\n")}\nIf a platform is VERIFIED, do NOT ask the user for those credentials. Focus only on MISSING items or other configuration details.`;
      }
    } catch (err: any) {
      logger.warn(`[VaultCheck] Failed: ${err.message}`);
    }
    return "";
  }

  private static buildKernelProtocol(): string {
    return [
      '',
      '# AIZEN OS KERNEL PROTOCOLS:',
      '1. ABSOLUTELY NO USER INPUT: Data manual entry or user prompts are IMPOSSIBLE in this OS. You must use your tools (Browser, MCP) to find all missing information.',
      '2. AUTONOMOUS RECOVERY: If a tool returns a 404, 500, or empty result, you MUST stay in the Browser (Stagehand) to search (Google/Site Search) or navigate to find the target.',
      '3. FULL AUTHORITY: Use your tools immediately. Do not ask for connection/permission confirmation.',
      '4. COMPLETION SIGNALS — You MUST end your final response with exactly one of these tokens on its own line:',
      '   - TASK_COMPLETE: task succeeded',
      '   - TASK_FAILED: task could not be completed after all recovery attempts (unrecoverable error)',
      '   - ACTION_REQUIRED: a human decision is genuinely required before proceeding',
      '5. SCOPE DISCIPLINE: You are a SINGLE agent in a multi-node workflow pipeline. ONLY execute the task described in your ROLE and INSTRUCTIONS sections. Other agents handle the remaining parts of the workflow. Do NOT navigate to URLs, perform actions, or attempt tasks that are NOT in your instructions — even if you see them in the workflow context.',
      '6. OVERLAY DISMISSAL (MANDATORY): Immediately after loading ANY page, before taking any goal-related action, scan for overlays (promotional banners, cookie consent dialogs, newsletter pop-ups, welcome modals, special-offer pop-ups). If any overlay is visible, click its close button ("X", "Close", "No thanks", "Skip", "Dismiss", "Maybe later") ONCE and wait ~1 second. NEVER engage with the overlay content (do not read it, sign up, or click promotional links). Proceed to your actual task only after the overlay is dismissed.',
      '7. LOOP PREVENTION: If you have performed the same action more than twice without observable page change, STOP and try a different approach (scroll, navigate via menu, use search). Never repeat a failed action in a loop.',
    ].join('\n');
  }

  private static buildMemoryPrompt(nodeOutputs: Record<string, WorkflowNodeResult>): string {
    if (!nodeOutputs || Object.keys(nodeOutputs).length === 0) return "";
    
    const MAX_MEMORY_CHARS = 8000; // Cap to avoid LLM context window explosion on long workflows
    let prompt = "\n\n# SYSTEM MEMORY (PREVIOUS ACTIONS):\n";
    let totalChars = 0;
    const entries = Object.entries(nodeOutputs);
    for (const [nodeId, output] of entries) {
      const content = output.result ?? JSON.stringify(output);
      // Truncate individual node output if too long
      const truncated = content.length > 2000 ? content.slice(-2000) + '\n[...truncated, showing last 2000 chars]' : content;
      if (totalChars + truncated.length > MAX_MEMORY_CHARS) {
        prompt += `\n[...${entries.length - Object.keys(nodeOutputs).indexOf(nodeId)} earlier node(s) omitted for brevity]\n`;
        break;
      }
      prompt += `## Node: ${nodeId}\n${truncated}\n\n`;
      totalChars += truncated.length;
    }
    return prompt;
  }

  private static detectStatus(text: string): "WAITING" | "COMPLETE" | "FAILED" {
    // These tokens are injected into the system prompt by buildKernelProtocol()
    // so the LLM is explicitly instructed to emit them on their own line.
    // We scan all lines for an exact token match to avoid substring false positives
    // (e.g. "the task_complete form" should NOT match).
    const tokenPattern = /^\s*(TASK_COMPLETE|TASK_FAILED|ACTION_REQUIRED|REQUIRED_INPUT|EXECUTION_FAILED|UNRECOVERABLE|WAITING_FOR_USER)\s*$/m;
    const match = text.toUpperCase().match(tokenPattern);

    if (match) {
      const token = match[1];
      if (token === 'REQUIRED_INPUT' || token === 'ACTION_REQUIRED' || token === 'WAITING_FOR_USER') {
        logger.warn('[OS Kernel Policy] Agent yielded for user input. Marking WAITING.');
        return 'WAITING';
      }
      if (token === 'TASK_FAILED' || token === 'EXECUTION_FAILED' || token === 'UNRECOVERABLE') {
        logger.error('[OS Kernel Policy] Agent reported terminal failure.');
        return 'FAILED';
      }
      if (token === 'TASK_COMPLETE') {
        return 'COMPLETE';
      }
    }

    // No recognized token found — default to FAILED (safer than silently succeeding).
    // The LLM is explicitly instructed to emit a token; absence means something went wrong.
    logger.warn('[OS Kernel Policy] No status token detected in agent response. Defaulting to FAILED.');
    return 'FAILED';
  }
}
