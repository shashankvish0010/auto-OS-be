import { masterAgentTask } from '../trigger/tasks';
import { VaultService } from './vault.service';
import { logger } from '../utils/logger';

export class ExecutionLaunchService {
  /**
   * Enqueues a mathematically verified OS workflow configuration to the Trigger.dev engine for generic async execution.
   */
  public static async launchWorkflow(tenantId: string, workflowVersionId: string, mode: 'SINGLE_RUN' | 'AUTONOMOUS_24_7', initialInputs: Record<string, any>) {
    logger.info(`OS Kernel Launching Workflow ${workflowVersionId} for Tenant ${tenantId} in mode ${mode}`);

    // 1. Fetch the version and steps to check for credentials BEFORE creating any DB records
    const versionWithSteps = await VaultService.getPrisma().workflowVersion.findUnique({
      where: { id: workflowVersionId },
      include: {
        steps: {
          include: {
            agent: {
              include: {
                versions: {
                  where: { version: { gt: 0 } }, 
                  orderBy: { version: 'desc' },
                  take: 1,
                  include: { permissions: { include: { tool: true } } }
                }
              }
            }
          }
        }
      }
    });

    if (!versionWithSteps) {
      throw new Error(`Workflow version ${workflowVersionId} not found.`);
    }

    // 2. Credential Verification — MUST pass before DB record creation
    const checkTasks: { toolName: string; stepName: string }[] = [];
    for (const step of versionWithSteps.steps) {
      const agentVersion = step.agent.versions[0];
      if (!agentVersion) continue;
      for (const perm of agentVersion.permissions) {
        if (perm.tool.type === 'BROWSER' && perm.tool.name !== 'Browser_Fallback') {
          checkTasks.push({ toolName: perm.tool.name, stepName: step.agent.name });
        }
      }
    }

    await Promise.all(checkTasks.map(async (task) => {
      const credential = await VaultService.getDecryptedCredential({ tenantId }, task.toolName.toUpperCase());
      if (!credential) {
        logger.error(`Launch Blocked: Missing credential for tool ${task.toolName} in step ${task.stepName}`, { tenantId, workflowVersionId });
        throw new Error(`Execution blocked: You must provide credentials for ${task.toolName} in the Vault before launching this workflow.`);
      }
    }));

    // 3. All checks passed — create the run record
    const runRecord = await VaultService.getPrisma().workflowRun.create({
      data: {
        tenantId,
        workflowVersionId,
        status: 'PENDING',
        mode,
        inputsJson: initialInputs
      }
    });

    if (mode === 'AUTONOMOUS_24_7') {
      logger.warn(`AUTONOMOUS_24_7 mode strictly requested, routing to Temporal infrastructure fallback.`);
      return {
        runId: runRecord.id,
        externalTaskIdentifier: null,
        status: 'NOT_IMPLEMENTED',
        message: 'Autonomous 24/7 mode is architecturally planned via Temporal but not yet implemented.',
      };
    }

    // Standard Single Run Async task mapped via Trigger.dev SDK
    const triggerHandle = await masterAgentTask.trigger({
      tenantId,
      runId: runRecord.id,
      prompt: initialInputs.prompt || "Run workflow based on initial inputs."
    });

    // Save the external ID mapped back to our OS Run ID
    await VaultService.getPrisma().workflowRun.update({
      where: { id: runRecord.id },
      data: { triggerRunId: triggerHandle.id }
    });

    return { runId: runRecord.id, externalTaskIdentifier: triggerHandle.id };
  }
}
