import { StateGraph, END, START, Annotation } from '@langchain/langgraph';
import { logger } from '../utils/logger';
import { VaultService } from './vault.service';
import { ExecutionToolService } from './execution.tool.service';
import { ExecutionService } from './execution.service';
import { OSKernelState, WorkflowNodeResult } from '../types/workflow.types';

// Define the graph state schema using the recommended Annotation.Root() pattern
// (LangGraph v0.2+). This gives compile-time type safety on all state updates.
const OSKernelStateAnnotation = Annotation.Root({
  globalPrompt: Annotation<string>({ reducer: (_, y) => y ?? '', default: () => '' }),
  lastResult: Annotation<WorkflowNodeResult | null>({ reducer: (_, y) => y ?? null, default: () => null }),
  nodeOutputs: Annotation<Record<string, WorkflowNodeResult>>({
    reducer: (x, y) => ({ ...x, ...y }),
    default: () => ({}),
  }),
  tenantId: Annotation<string>({ reducer: (_, y) => y ?? '', default: () => '' }),
  runId: Annotation<string>({ reducer: (_, y) => y ?? '', default: () => '' }),
  error: Annotation<string | null>({ reducer: (_, y) => y ?? null, default: () => null }),
  // Per-node status map — avoids last-write-wins race on lastResult during fan-out
  nodeStatus: Annotation<Record<string, 'COMPLETE' | 'WAITING' | 'FAILED'>>({
    reducer: (x, y) => ({ ...x, ...y }),
    default: () => ({}),
  }),
});

// Compiled graph cache — keyed by workflowVersionId
// Uses TTL to ensure updated workflows take effect without a restart.
const GRAPH_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const compiledGraphCache = new Map<string, { graph: any; compiledAt: number }>();

export class WorkflowCompilationService {
  /**
   * Translates the mathematically verified Prisma Database OS constraints into a physical LangGraph object.
   */
  public static async compileToLangGraph(workflowVersionId: string) {
    logger.info(`Compiling mathematically checked DB schema ${workflowVersionId} to runnable StateGraph`);

    // Return cached graph if available and not expired
    const cached = compiledGraphCache.get(workflowVersionId);
    if (cached && (Date.now() - cached.compiledAt) < GRAPH_CACHE_TTL_MS) {
      logger.info(`[OS Kernel] Returning cached compiled graph for version ${workflowVersionId}`);
      return cached.graph;
    }
    if (cached) {
      logger.info(`[OS Kernel] Cache expired for version ${workflowVersionId}. Recompiling.`);
      compiledGraphCache.delete(workflowVersionId);
    }

    const prisma = VaultService.getPrisma();

    // 1. Validate OS Status
    const version = await prisma.workflowVersion.findUnique({
      where: { id: workflowVersionId },
      include: {
        workflow: true,
        steps: {
          orderBy: { stepOrder: 'asc' },
          include: {
            agent: {
              include: {
                versions: {
                  take: 1,
                  orderBy: { version: 'desc' },
                  include: { permissions: { include: { tool: true } } }
                }
              }
            }
          }
        }
      }
    });

    if (!version) {
      throw new Error(`OS Kernel Error: Workflow version ${workflowVersionId} not found.`);
    }

    if (version.status !== 'VERIFIED') {
      if (process.env.NODE_ENV === 'production') {
        throw new Error(
          `OS Kernel Error: Workflow version ${workflowVersionId} has status '${version.status}'. Only VERIFIED workflows can be compiled and run in production.`
        );
      }
      logger.warn(`[OS Kernel] Workflow ${workflowVersionId} is not VERIFIED (status: ${version.status}). Allowing in non-production only.`);
    }

    // 2. Initialize the StateGraph using the typed Annotation defined at the top of this module.
    const workflowBuilder = new StateGraph(OSKernelStateAnnotation);

    // 3. Register compiled Agent Nodes
    const steps = version.steps || [];
    const nodeIdMap: Record<string, string> = {}; // Maps DB Step ID to Graph Node Name

    for (const step of steps) {
      const agentVer = step.agent.versions[0];
      if (!agentVer) {
        throw new Error(
          `OS Kernel Error: Agent '${step.agent.name}' (step ${step.stepOrder}) has no published version. Publish the agent before running this workflow.`
        );
      }
      // Robust naming: collapse multiple non-word characters into single dashes
      const sanitizedAgentName = step.agent.name.replace(/[^\w]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
      const nodeName = `node-${step.stepOrder}-${sanitizedAgentName}`;
      nodeIdMap[step.id] = nodeName;

      workflowBuilder.addNode(nodeName, async (state: OSKernelState) => {
        logger.info(`[OS Kernel Node Execution] Starting ${nodeName} for ${step.agent.role}`);

        // 1. Recover existing state if COMPLETE
        const stepRecord = await prisma.workflowRunStep.findFirst({
          where: { runId: state.runId, agentId: step.agentId, status: 'COMPLETE' },
          orderBy: { completedAt: 'desc' }
        });

        if (stepRecord && stepRecord.outputsJson) {
          logger.info(`[OS Kernel Node Persistence] Node ${nodeName} recovered from persistence.`);
          const meta = stepRecord.outputsJson as unknown as WorkflowNodeResult;
          return {
            ...state,
            lastResult: meta,
            nodeOutputs: { ...state.nodeOutputs, [nodeName]: meta },
          };
        }

        // 2. Prepare Execution Context
        const currentStepRecord = await prisma.workflowRunStep.create({
          data: {
            runId: state.runId,
            agentId: step.agentId,
            status: 'PENDING',
            startedAt: new Date()
          }
        });

        try {
          // 2. Prepare Execution Context
          const permissions = agentVer?.permissions || [];
          const tools: any[] = [
            ExecutionToolService.createMediaIngestTool(state.tenantId) // Always inject system tools
          ];

          // Inject Registered Protocols (MCP, etc)
          for (const perm of permissions) {
            if (perm.tool.type === 'MCP') {
              const config = perm.tool.configJson as any;
              tools.push(ExecutionToolService.createMCPTool(config.baseUrl, perm.tool.name));
            }
          }

          let executionResult: WorkflowNodeResult;
          const browserPermission = permissions.find((p: any) => p.tool.type === 'BROWSER');
          const agentVerWithAgent = { ...agentVer, agent: step.agent };
          const nodeInstructions = (step.conditionJson as any)?.instructions;

          // 3. Delegate to Execution Service
          if (browserPermission) {
            executionResult = await ExecutionService.executeBrowserStep(state, agentVerWithAgent as any, browserPermission, tools, nodeInstructions);
          } else if (tools.length > 0) {
            executionResult = await ExecutionService.executeNativeStep(state, agentVerWithAgent as any, tools, nodeInstructions);
          } else {
            executionResult = await ExecutionService.executeReasoningStep(state, agentVerWithAgent as any, nodeInstructions);
          }

          // 4. Finalize Execution
          if (executionResult.status === 'WAITING') {
            await prisma.workflowRun.update({
              where: { id: state.runId },
              data: { status: 'WAITING' }
            });
          }

          await prisma.workflowRunStep.update({
            where: { id: currentStepRecord.id },
            data: {
              status: executionResult.status === 'WAITING' ? 'PENDING' : 'COMPLETE',
              completedAt: new Date(),
              outputsJson: executionResult as any
            }
          });

          return {
            ...state,
            lastResult: executionResult,
            nodeOutputs: { ...state.nodeOutputs, [nodeName]: executionResult },
            // Track per-node status to guard fan-out routing against race conditions
            nodeStatus: { ...(state as any).nodeStatus, [nodeName]: executionResult.status },
          };

        } catch (err: any) {
          logger.error(`[OS Kernel Node Error] Node ${nodeName} failed: ${err.message}`);
          await (prisma.workflowRunStep as any).update({
            where: { id: currentStepRecord.id },
            data: { status: 'FAILED', completedAt: new Date(), outputsJson: { error: err.message, status: 'FAILED' } }
          });
          return { ...state, error: err.message };
        }
      });
    }

    // 5. DETERMINISTIC EDGE COMPILATION & CONDITIONAL ROUTING
    //
    // Build two lookup maps:
    //   reactFlowIdToNodeName: rfId  → nodeName  (for resolving edge targets)
    //   stepIdToNodeName:      stepId → nodeName  (fallback when rfId is missing)
    const reactFlowIdToNodeName: Record<string, string> = {};
    for (const step of steps) {
      const config = step.conditionJson as any;
      // Prefer explicit originalId, then first-edge source, then positional fallback
      const rfId = config?.originalId
        ?? (Array.isArray(config) && config.length > 0 ? config[0].source : null)
        ?? `n${step.stepOrder}`;
      reactFlowIdToNodeName[rfId] = nodeIdMap[step.id];
      // Also map the DB step ID directly so edge targets that use step IDs resolve
      reactFlowIdToNodeName[step.id] = nodeIdMap[step.id];
    }

    // Find the true start node: min stepOrder (not just === 0, in case numbering starts at 1)
    const sortedSteps = [...steps].sort((a, b) => a.stepOrder - b.stepOrder);
    let startNodeName: string | null = sortedSteps.length > 0 ? nodeIdMap[sortedSteps[0].id] : null;

    for (const step of steps) {
      const sourceName = nodeIdMap[step.id];
      const config = step.conditionJson as any;
      const edges = Array.isArray(config) ? config : (config?.edges || []);

      // 5.1 Resolve edge targets — fall back to stepId lookup if rfId lookup misses
      const allTargets = edges
        .map((e: any) => reactFlowIdToNodeName[e.target] ?? reactFlowIdToNodeName[e.targetId] ?? null)
        .filter(Boolean) as string[];

      const pathMap: Record<string, string | typeof END> = { halt: END };
      allTargets.forEach((target: string, i: number) => {
        pathMap[`next_${i}`] = target;
      });

      // If no targets, terminal node routes to END
      if (allTargets.length === 0) {
        pathMap['next_0'] = END;
      }

      /**
       * OS KERNEL ROUTING LOGIC:
       * Reads nodeStatus[sourceName] instead of lastResult to avoid the fan-out
       * race condition where a concurrent branch's result overwrites lastResult
       * before this router runs.
       */
      workflowBuilder.addConditionalEdges(
        sourceName as any,
        (state: OSKernelState) => {
          // Read this node's own status from the per-node map (fan-out safe)
          const nodeStatus = (state as any).nodeStatus as Record<string, string>;
          const ownStatus = nodeStatus?.[sourceName] ?? state.lastResult?.status;

          if (!ownStatus) return ['halt'];
          if (ownStatus === 'WAITING') {
            logger.info(`[OS Kernel Routing] Node ${sourceName} WAITING. Halting.`);
            return ['halt'];
          }
          if (ownStatus === 'FAILED') {
            logger.error(`[OS Kernel Routing] Node ${sourceName} FAILED. Halting branches.`);
            return ['halt'];
          }
          if (ownStatus === 'COMPLETE') {
            if (allTargets.length > 0) {
              const paths = allTargets.map((_: any, i: number) => `next_${i}`);
              logger.info(`[OS Kernel Routing] Node ${sourceName} COMPLETE. Fan-out to ${allTargets.length} branches: ${allTargets.join(', ')}`);
              return paths;
            }
            logger.info(`[OS Kernel Routing] Node ${sourceName} COMPLETE. Reaching terminal END.`);
            return ['next_0'];
          }

          return ['halt'];
        },
        pathMap as any
      );
    }

    if (!startNodeName) {
      throw new Error(`OS Kernel Error: No start node found for workflow version ${workflowVersionId}. Ensure at least one step exists.`);
    }

    // 6. ORPHAN NODE DETECTION & PARALLEL START CONNECTION
    // Build set of all nodes that have at least one incoming edge.
    // Any node NOT in this set (other than the primary start node) is an
    // orphan — the LLM generated it as a parallel root with no predecessor.
    // We connect every orphan directly from START so LangGraph can fan-out.
    const nodesWithIncomingEdge = new Set<string>();
    for (const step of steps) {
      const config = step.conditionJson as any;
      const edges = Array.isArray(config) ? config : (config?.edges || []);
      for (const e of edges) {
        const targetName = reactFlowIdToNodeName[e.target] ?? reactFlowIdToNodeName[e.targetId] ?? null;
        if (targetName) nodesWithIncomingEdge.add(targetName);
      }
    }

    const allNodeNames = Object.values(nodeIdMap);
    const orphanNodes = allNodeNames.filter(n => n !== startNodeName && !nodesWithIncomingEdge.has(n));

    if (orphanNodes.length > 0) {
      logger.warn(
        `[OS Kernel] Detected ${orphanNodes.length} orphan node(s) with no incoming edges: ${orphanNodes.join(', ')}. ` +
        `Auto-connecting from START for parallel fan-out.`
      );
    }

    // Connect primary start node
    workflowBuilder.addEdge(START, startNodeName as any);

    // Connect all orphan nodes from START (parallel roots)
    for (const orphan of orphanNodes) {
      workflowBuilder.addEdge(START, orphan as any);
      logger.info(`[OS Kernel] Added edge: START → ${orphan}`);
    }

    const compiled = workflowBuilder.compile();
    // Cache by version ID with TTL so updated workflows take effect
    compiledGraphCache.set(workflowVersionId, { graph: compiled, compiledAt: Date.now() });
    return compiled;
  }
}
