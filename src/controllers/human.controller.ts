import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { HumanInputService } from '../services/human.input.service';
import { VaultService } from '../services/vault.service';
import { logger } from '../utils/logger';

const ResolveActionSchema = z.object({
  actionId: z.string().uuid(),
  payload: z.record(z.any()), // e.g. { "otp": "123456" } or { "email": "x", "password": "y" }
});

export const resolveAction = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { actionId, payload } = ResolveActionSchema.parse(req.body);
    logger.info(`Resolving Human Action Request for Ticket ${actionId}`);

    const result = await HumanInputService.resolveAction(actionId, payload);

    const message = (result as any).status === 'VERIFIED'
      ? 'Platform login verified. Session persisted for future workflow runs.'
      : 'Human Action Resolved. OS Kernel resuming workflow execution.';

    return res.status(200).json({
      success: true,
      message,
      data: result
    });

  } catch (error: any) {
    if (error.name === 'ZodError') return res.status(400).json({ error: error.errors });
    next(error);
  }
};

/**
 * GET /workflows/actions/:actionId
 * Polls the current status of any ActionRequired record.
 * Used by the frontend to confirm OTP submission completed.
 */
export const getActionStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actionId = req.params.actionId as string;
    if (!actionId) return res.status(400).json({ success: false, message: 'actionId is required.' });

    const prisma = VaultService.getPrisma();
    const action = await prisma.actionRequired.findUnique({
      where: { id: actionId },
      select: { id: true, type: true, status: true, description: true, fields: true, createdAt: true },
    });

    if (!action) {
      return res.status(404).json({ success: false, message: 'Action not found.' });
    }

    return res.status(200).json({ success: true, action });

  } catch (error: any) {
    logger.error('Error fetching action status', error);
    next(error);
  }
};
