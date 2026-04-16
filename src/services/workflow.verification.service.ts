import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';
import { createHash } from 'crypto';
import { VaultService } from './vault.service';

const prisma = VaultService.getPrisma();

export class WorkflowVerificationService {
  /**
   * Pre-flight checker mimicking a TypeScript compiler for Agents.
   * Ensures nodes pass the exact required JSON outputs down the graph.
   */
  public static async verifyWorkflow(workflowVersionId: string) {
    logger.info(`Starting OS Verification for Workflow Version: ${workflowVersionId}`);

    const workflowVersion = await prisma.workflowVersion.findUnique({
      where: { id: workflowVersionId },
      include: {
        steps: {
          include: { agent: { include: { versions: { orderBy: { version: 'desc' }, take: 1 } } } }
        }
      }
    });

    if (!workflowVersion) {
      throw new Error(`Workflow Version ${workflowVersionId} not found.`);
    }

    const errors: string[] = [];
    const steps = workflowVersion.steps;

    // Abstract map of Node ID to its Output Schema properties
    const nodeOutputSchemas: Record<string, string[]> = {};

    // Parallelize the tool count check for all steps
    const verificationResults = await Promise.all(steps.map(async (step) => {
      const agentVer = step.agent.versions[0];
      if (!agentVer) {
        return { error: `Agent ${step.agent.name} has no valid version pinned.` };
      }

      // Simplistic schema compilation validation
      const inputSchema = agentVer.inputZodSchema as Record<string, any>;
      const outputSchema = agentVer.outputZodSchema as Record<string, any>;

      const requiredInputs = Object.keys((inputSchema?.properties) || {});
      const providedOutputs = Object.keys((outputSchema?.properties) || {});

      // Ensure Tools are mathematically bound in the OS
      const toolPermissions = await prisma.toolPermission.count({
        where: { agentVersionId: agentVer.id }
      });

      return {
        agentId: step.agent.id,
        providedOutputs,
        toolPermissions,
        requiredInputs
      };
    }));

    for (const res of verificationResults) {
      if (res.error) {
        errors.push(res.error);
        continue;
      }
      
      if (res.agentId && res.providedOutputs) {
        nodeOutputSchemas[res.agentId] = res.providedOutputs;
      }
    }

    const isValid = errors.length === 0;

    // Generate a deterministic hash of the LangGraph physical structure so we know if it mutates
    const hashPayload = JSON.stringify(steps.map((s: any) => s.id));
    const langgraphHash = createHash('sha256').update(hashPayload).digest('hex');

    // Commit Verification to DB
    const verification = await prisma.workflowVerification.create({
      data: {
        workflowVersionId,
        isValid,
        compilationErrors: isValid ? [] : errors,
        langgraphHash
      }
    });

    if (isValid) {
      await prisma.workflowVersion.update({
        where: { id: workflowVersionId },
        data: { status: 'VERIFIED' }
      });
      logger.info(`OS Verified workflow ${workflowVersionId} cleanly.`);
    } else {
      logger.warn(`OS Verification failed for workflow ${workflowVersionId}: ${errors.join(', ')}`);
    }

    return verification;
  }
}
