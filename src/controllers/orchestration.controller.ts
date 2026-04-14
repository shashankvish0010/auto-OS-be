import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { masterAgentTask } from '../trigger/tasks';
import { PlannerInputSchema } from '../interfaces/schemas';
import { logger } from '../utils/logger';
import { VaultService } from '../services/vault.service';

const prisma = VaultService.getPrisma();

export const launchWorkflow = async (req: Request, res: Response, next: NextFunction) => {
  // This endpoint is a legacy dev-shortcut. Block it in production.
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ error: 'Not found' });
  }

  try {
    // 1. Zod Validation
    const payload = PlannerInputSchema.parse(req.body);
    const runId = uuidv4();

    logger.info(`Valid Orchestration Request Received for Tenant ${payload.tenantId}`);

    // 2. Multi-Tenant DB Persistence (Execution Tracking)
    // Validate Tenant exists
    const tenant = await prisma.tenant.findUnique({ where: { id: payload.tenantId } });
    if (!tenant) return res.status(403).json({ error: "Invalid Tenant" });

    // Ensure we have a generic test workflow mapped to this tenant
    let testWorkflow = await prisma.workflow.findFirst({
      where: { tenantId: payload.tenantId, name: 'dummy_ugc_workflow' },
      include: { versions: true }
    });

    if (!testWorkflow) {
      testWorkflow = await prisma.workflow.create({
        data: {
          tenantId: payload.tenantId,
          name: 'dummy_ugc_workflow',
          description: 'Auto-generated dummy workflow',
          versions: {
            create: [
              { version: 1, status: 'PUBLISHED' }
            ]
          }
        },
        include: { versions: true }
      });
    }

    const versionId = testWorkflow.versions[0]?.id;
    if (!versionId) {
      return res.status(500).json({ error: 'Workflow exists but has no versions. Database may be in an inconsistent state.' });
    }

    const runRecord = await prisma.workflowRun.create({
      data: {
        id: runId,
        tenantId: payload.tenantId,
        workflowVersionId: versionId,
        status: "PENDING",
        mode: "SINGLE_RUN",
        inputsJson: payload as any
      }
    });

    // 3. Dispatch to Trigger.dev Durably
    const handle = await masterAgentTask.trigger({
      tenantId: payload.tenantId,
      runId: runRecord.id,
      prompt: payload.requestPrompt
    });

    // 4. Return accepted async trace ID immediately
    res.status(202).json({
      success: true,
      message: 'Workflow Enqueued Durably with Trigger.dev',
      runId,
      triggerRunId: handle.id,
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ error: error.errors });
    }
    next(error);
  }
};
