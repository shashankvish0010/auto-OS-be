import { logger } from '../utils/logger';
import { VaultService } from './vault.service';

const prisma = () => VaultService.getPrisma();

export class RunTrackingService {
  /**
   * Tracks a specific state-machine step completion inside the workflow execution.
   */
  public static async logStepCompletion(runId: string, agentId: string, outputsJson: any) {
    logger.info(`OS Kernel Trace: Step Complete for Agent ${agentId} inside Run ${runId}`);

    return await prisma().workflowRunStep.create({
      data: {
        runId,
        agentId,
        status: 'COMPLETE',
        outputsJson,
        completedAt: new Date(),
      }
    });
  }

  /**
   * Finishes the overarching execution and logs final state.
   */
  public static async sealExecution(runId: string, finalJson: any) {
    logger.info(`OS Kernel Sealing run ${runId}`);

    await prisma().workflowOutput.create({
      data: {
        runId,
        finalJson
      }
    });

    return await prisma().workflowRun.update({
      where: { id: runId },
      data: {
        status: 'COMPLETE',
        completedAt: new Date()
      }
    });
  }
}
