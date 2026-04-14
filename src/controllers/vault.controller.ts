import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { VaultService } from '../services/vault.service';
import { SessionVerificationService } from '../services/session.verification.service';
import * as JobStore from '../services/verification.job.store';
import { logger } from '../utils/logger';

const StoreCredentialSchema = z.object({
  tenantId: z.string().uuid(),
  serviceName: z.string().min(1, 'serviceName is required.'),
  credential: z.string().min(1, 'credential cannot be empty.'),
});

const VerifyCredentialSchema = z.object({
  tenantId: z.string().uuid(),
  serviceName: z.string().min(1, 'serviceName is required.'),
});

/**
 * POST /vault/credentials
 * Securely stores or updates an AES-256-GCM encrypted credential for a tenant + service pair.
 */
export const storeCredential = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { tenantId, serviceName, credential } = StoreCredentialSchema.parse(req.body);
    logger.info(`Vault credential store requested for service '${serviceName}'`, { tenantId });

    const result = await VaultService.storeCredential({ tenantId }, serviceName, credential);

    return res.status(201).json({
      success: true,
      message: 'Credential stored securely in Vault.',
      data: result,
    });

  } catch (error: any) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ success: false, errors: error.errors });
    }
    logger.error('Error storing vault credential', error);
    next(error);
  }
};

/**
 * POST /vault/credentials/verify
 * Enqueues a real browser login job and returns immediately with a jobId.
 * Poll the result via GET /vault/credentials/verify/:jobId.
 */
export const verifyCredential = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { tenantId, serviceName } = VerifyCredentialSchema.parse(req.body);
    logger.info(`Credential verification requested for service '${serviceName}'`, { tenantId });

    // Create job record immediately — return 202 before the browser session starts
    const job = JobStore.createJob(tenantId, serviceName);

    // Fire browser verification in the background — do NOT await
    SessionVerificationService.verifyAndPersistLogin(tenantId, serviceName)
      .then((result) => JobStore.completeJob(job.jobId, result))
      .catch((err) => JobStore.failJob(job.jobId, err.message ?? String(err)));

    return res.status(202).json({
      success: true,
      message: 'Verification job started. Poll the jobId for the result.',
      jobId: job.jobId,
      pollUrl: `/api/v1/vault/credentials/verify/${job.jobId}`,
    });

  } catch (error: any) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ success: false, errors: error.errors });
    }
    logger.error('Error starting credential verification', error);
    next(error);
  }
};

/**
 * GET /vault/credentials/verify/:jobId
 * Polls the result of a background credential verification job.
 */
export const pollVerificationJob = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { jobId } = req.params;
    const job = JobStore.getJob(String(jobId));

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found or expired (TTL: 15 minutes).',
      });
    }

    if (job.status === 'PENDING') {
      return res.status(202).json({
        success: true,
        status: 'PENDING',
        message: 'Verification is still in progress. Poll again in 3 seconds.',
        jobId: job.jobId,
      });
    }

    const result = job.result!;

    if (result.status === 'NO_CREDENTIAL') {
      return res.status(404).json({
        success: false,
        status: 'NO_CREDENTIAL',
        message: `No credential found in Vault for '${job.serviceName}'. Store it first via POST /vault/credentials.`,
        jobId: job.jobId,
      });
    }

    if (result.status === 'FAILED') {
      return res.status(422).json({
        success: false,
        status: 'FAILED',
        message: 'Login verification failed.',
        reason: result.reason,
        jobId: job.jobId,
      });
    }

    if (result.status === 'OTP_REQUIRED') {
      return res.status(200).json({
        success: true,
        status: 'OTP_REQUIRED',
        actionId: result.actionId,
        description: result.description,
        message: 'OTP required. Submit via POST /api/v1/workflows/resolve-action.',
        jobId: job.jobId,
      });
    }

    // VERIFIED
    return res.status(200).json({
      success: true,
      status: 'VERIFIED',
      message: `${job.serviceName} login verified. Session cookies persisted for future workflow runs.`,
      jobId: job.jobId,
    });

  } catch (error: any) {
    logger.error('Error polling verification job', error);
    next(error);
  }
};

/**
 * GET /vault/actions/:actionId
 * Polls the status of a verification action (OTP_REQUIRED, RESOLVED, FAILED).
 * Frontend uses this to know when OTP submission completed successfully.
 */
export const getVerificationActionStatus = async (req: Request, res: Response, next: NextFunction) => {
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
    logger.error('Error fetching verification action status', error);
    next(error);
  }
};
