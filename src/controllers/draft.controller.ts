import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { VaultService } from '../services/vault.service';
import { draftWorkflowTask } from '../trigger/tasks';
import { logger } from '../utils/logger';

// Validate the incoming API request boundary
const DraftInputSchema = z.object({
  tenantId: z.string().uuid(),
  prompt: z.string().min(10, 'Prompt must contain at least 10 characters.'),
});

/**
 * Initiates a background drafting process.
 * Returns a draftId immediately (202 Accepted).
 */
export const createWorkflowDraft = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payload = DraftInputSchema.parse(req.body);
    logger.info(`Received Draft Request from ${payload.tenantId}`);

    const prisma = VaultService.getPrisma();

    // 1. Create a placeholder in the DB
    const draft = await prisma.workflowDraft.create({
      data: {
        tenantId: payload.tenantId,
        prompt: payload.prompt,
        status: 'PENDING'
      }
    });

    // 2. Trigger the background task
    await draftWorkflowTask.trigger({
      draftId: draft.id,
      tenantId: payload.tenantId,
      prompt: payload.prompt
    });

    // 3. Respond with 202
    return res.status(202).json({
      success: true,
      message: 'Drafting initiated in background.',
      draftId: draft.id,
      status: 'PENDING'
    });

  } catch (error: any) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ error: error.errors });
    }
    logger.error('Error initiating workflow draft', error);
    next(error);
  }
};

/**
 * Polling endpoint to check status of a background draft.
 */
export const getDraftStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params as { id: string };
    const prisma = VaultService.getPrisma();

    const draft = await prisma.workflowDraft.findUnique({
      where: { id }
    });

    if (!draft) {
      return res.status(404).json({ success: false, message: 'Draft not found.' });
    }

    return res.status(200).json({
      success: true,
      status: draft.status,
      draft: draft.result,
      error: draft.error
    });

  } catch (error: any) {
    next(error);
  }
};
