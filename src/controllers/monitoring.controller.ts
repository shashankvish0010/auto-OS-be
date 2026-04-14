import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { WorkflowStatusService } from '../services/workflow.status.service';
import { logger } from '../utils/logger';

const RunIdSchema = z.object({
  runId: z.string().uuid(),
});

export const getRunStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { runId } = RunIdSchema.parse(req.params);
    logger.info(`Fetching status for run ${runId}`);

    const progress = await WorkflowStatusService.getRunProgress(runId);

    return res.status(200).json({
      success: true,
      data: progress
    });

  } catch (error: any) {
    if (error.name === 'ZodError') return res.status(400).json({ error: error.errors });
    next(error);
  }
};

export const getRunAssets = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { runId } = RunIdSchema.parse(req.params);
    logger.info(`Fetching assets for run ${runId}`);

    const assets = await WorkflowStatusService.getRunAssets(runId);

    return res.status(200).json({
      success: true,
      assets
    });

  } catch (error: any) {
    if (error.name === 'ZodError') return res.status(400).json({ error: error.errors });
    next(error);
  }
};

export const getRunOutput = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { runId } = RunIdSchema.parse(req.params);
    logger.info(`Fetching output for run ${runId}`);

    const output = await WorkflowStatusService.getRunOutput(runId);

    return res.status(200).json({
      success: true,
      data: output
    });

  } catch (error: any) {
    if (error.name === 'ZodError') return res.status(400).json({ error: error.errors });
    next(error);
  }
};

export const listAllOutputs = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const outputs = await WorkflowStatusService.getAllOutputs();

    return res.status(200).json({
      success: true,
      data: outputs
    });
  } catch (error: any) {
    next(error);
  }
};
