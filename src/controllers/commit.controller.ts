import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AgentGenerationService } from '../services/agent.generation.service';
import { logger } from '../utils/logger';

const CommitInputSchema = z.object({
  tenantId: z.string().uuid(),
  draftName: z.string().min(3, 'Draft name must be at least 3 characters.'),
  reactFlowNodes: z.array(z.any()),
  reactFlowEdges: z.array(z.any()),
});

/**
 * POST /workflows/commit
 * Converts a UI draft (ReactFlow graph) into a permanent DB-backed Workflow & Version.
 */
export const commitWorkflow = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payload = CommitInputSchema.parse(req.body);
    logger.info(`Commit Request Received for Workflow: ${payload.draftName}`);

    const result = await AgentGenerationService.commitDraftToWorkflowVersion(payload);

    return res.status(201).json({
      success: true,
      message: 'Workflow committed to database successfully.',
      workflowId: result.workflowId,
      versionId: result.versionId,
      credsNeeded: result.credsNeeded
    });

  } catch (error: any) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ success: false, errors: error.errors });
    }
    logger.error('Error committing workflow', error);
    next(error);
  }
};
