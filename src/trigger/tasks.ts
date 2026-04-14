import { task, timeout } from "@trigger.dev/sdk/v3";
import { logger } from "../utils/logger";
import { VaultService } from '../services/vault.service';
import { WorkflowCompilationService } from '../services/workflow.compilation.service';
import { OSKernelState, WorkflowNodeResult } from '../types/workflow.types';

// NOTE: Prisma initialized inside task.run() to avoid module-level initialization that breaks Trigger.dev

/**
 * Master LangGraph Dynamic Orchestrator
 * This task replaces the previous hardcoded mock. It reads the Workflow definition
 * from the database and executes the LangGraph dynamically.
 */
export const masterAgentTask = task({
  id: "master-agent-workflow",
  retry: {
    maxAttempts: 2,
  },
  maxDuration: timeout.None, // Disable compute time limit
  run: async (payload: { tenantId: string; runId: string; prompt: string }) => {
    const { tenantId, runId, prompt } = payload;
    logger.info(`[OS Kernel Dynamic Orchestrator] Starting Execution for Run ${runId}`);

    const prisma = VaultService.getPrisma();

    try {
      // 1. Fetch the Execution Context from Prisma
      const run = await prisma.workflowRun.findUnique({
        where: { id: runId },
        include: { workflowVersion: true }
      });

      if (!run) {
        throw new Error(`Master Engine Error: Run ${runId} not found in Database.`);
      }

      // 3. Update Run Status to RUNNING immediately
      await prisma.workflowRun.update({
        where: { id: runId },
        data: { status: 'RUNNING', startedAt: new Date() }
      });

      // 4. Compile the Database constraints into a runnable LangGraph
      const app = await WorkflowCompilationService.compileToLangGraph(run.workflowVersionId);

      // 5. Invoke the Graph with standard payload
      logger.info(`[OS Kernel Dynamic Orchestrator] Invoking LangGraph for Run ${runId} (Version ${run.workflowVersionId})`);
      
      const executionResult = await app.invoke({
        globalPrompt: prompt,
        tenantId,
        runId,
        lastResult: null,
        nodeOutputs: {},
        nodeStatus: {},
        error: null
      }, { recursionLimit: 100 });

      const result = (executionResult as unknown) as OSKernelState;

      if (result.error) {
        throw new Error(`LangGraph Step Failure: ${result.error}`);
      }

      // 6. Finalize the Run in the Database
      await prisma.workflowRun.update({
        where: { id: runId },
        data: { 
          status: 'COMPLETE', 
          completedAt: new Date() 
        }
      });

      // Store the final output if available
      await prisma.workflowOutput.create({
        data: {
          runId,
          finalJson: result as any
        }
      });

      logger.info(`[OS Kernel Dynamic Orchestrator] Run ${runId} success. Status updated to COMPLETE.`);
      return { success: true, result };

    } catch (error: any) {
      logger.error(`[OS Kernel Dynamic Orchestrator] FATAL ERROR in Run ${runId}: ${error.message}`);
      
      // Update Database with failure state
      await prisma.workflowRun.update({
        where: { id: runId },
        data: { status: 'FAILED' }
      }).catch(err => logger.error("Failed to update failure status in DB", err));

      throw error;
    }
  },
});
