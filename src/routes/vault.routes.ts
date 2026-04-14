import { Router } from 'express';
import { storeCredential, verifyCredential, pollVerificationJob, getVerificationActionStatus } from '../controllers/vault.controller';

const router = Router();

// POST /api/v1/vault/credentials — Securely store a tenant platform credential
router.post('/credentials', storeCredential);

// POST /api/v1/vault/credentials/verify — Start async browser login job, returns jobId immediately
router.post('/credentials/verify', verifyCredential);

// GET /api/v1/vault/credentials/verify/:jobId — Poll verification job status
router.get('/credentials/verify/:jobId', pollVerificationJob);

// GET /api/v1/vault/actions/:actionId — Poll status of an OTP action
router.get('/actions/:actionId', getVerificationActionStatus);

export default router;
