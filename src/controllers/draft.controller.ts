import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { WorkflowAnalysisService } from '../services/workflow.analysis.service';
import { logger } from '../utils/logger';

// Validate the incoming API request boundary
const DraftInputSchema = z.object({
  tenantId: z.string().uuid(),
  prompt: z.string().min(10, 'Prompt must contain at least 10 characters.'),
});

export const createWorkflowDraft = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payload = DraftInputSchema.parse(req.body);
    logger.info(`Received Draft Request from ${payload.tenantId}`);

    // Call the Engine Core
    const draft = await WorkflowAnalysisService.draftWorkflowFromPrompt(
      payload.tenantId,
      payload.prompt
    );

    // If it was fundamentally rejected by the capability router or LLM bounds:
    if (draft.status === 'REJECTED_OS_LIMITS') {
      return res.status(422).json({
        success: false,
        message: 'The OS cannot logically execute this workflow given current registered limits.',
        draft
      });
    }

    // Success response formatted perfectly for the client (ReactFlow)
    return res.status(200).json({
      success: true,
      message: 'Draft successfully generated.',
      draft
    });

  } catch (error: any) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ error: error.errors });
    }
    logger.error('Error generating workflow draft', error);
    next(error);
  }
};
