import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { WorkflowVerificationService } from '../services/workflow.verification.service';
import { ExecutionLaunchService } from '../services/execution.launch.service';
import { logger } from '../utils/logger';

// Validators
const VerifyInputSchema = z.object({
  workflowVersionId: z.string().uuid(),
});

const LaunchInputSchema = z.object({
  tenantId: z.string().uuid(),
  workflowVersionId: z.string().uuid(),
  mode: z.enum(['SINGLE_RUN', 'AUTONOMOUS_24_7']).default('SINGLE_RUN'),
  inputs: z.record(z.any()).default({})
});

export const verifyWorkflow = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { workflowVersionId } = VerifyInputSchema.parse(req.body);
    logger.info(`Verifying workflow version ${workflowVersionId}`);

    const result = await WorkflowVerificationService.verifyWorkflow(workflowVersionId);

    if (!result.isValid) {
      return res.status(400).json({
        success: false,
        message: 'Workflow failed deterministic verification compilation.',
        errors: result.compilationErrors
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Workflow successfully verified mathematically mapping Zod constraints.',
      data: result
    });

  } catch (error: any) {
    if (error.name === 'ZodError') return res.status(400).json({ error: error.errors });
    next(error);
  }
};

export const launchWorkflow = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payload = LaunchInputSchema.parse(req.body);
    logger.info(`Launching workflow version ${payload.workflowVersionId}`);

    const result = await ExecutionLaunchService.launchWorkflow(
      payload.tenantId,
      payload.workflowVersionId,
      payload.mode,
      payload.inputs
    );

    return res.status(202).json({
      success: true,
      message: `Workflow enqueued natively inside Trigger.dev mapped as ${payload.mode}`,
      data: result
    });

  } catch (error: any) {
    if (error.name === 'ZodError') return res.status(400).json({ error: error.errors });
    next(error);
  }
};
