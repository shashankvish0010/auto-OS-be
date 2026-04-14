import { Router } from 'express';
import healthRoutes from './health.route';
import orchestrationRoutes from './orchestration.routes';
import draftRoutes from './draft.routes';
import verificationRoutes from './verification.routes';
import monitoringRoutes from './monitoring.routes';
import vaultRoutes from './vault.routes';
import { commitWorkflow } from '../controllers/commit.controller';
import { resolveAction, getActionStatus } from '../controllers/human.controller';

const router = Router();

router.use('/health', healthRoutes);

// Orchestration Engine Endpoints
router.use('/orchestrate', orchestrationRoutes);

// Drafting Engine (Planner)
router.use('/workflows', draftRoutes);

// Persistence (Commit Draft to DB)
router.post('/workflows/commit', commitWorkflow);

// OS Kernel Verification & Execution Engine
router.use('/workflows', verificationRoutes);

// OS Kernel Monitoring & Progress
router.use('/workflows/runs', monitoringRoutes);

// Secure Vault — Credential Provisioning & Verification
router.use('/vault', vaultRoutes);

// Human-in-the-Loop: submit OTP / missing credentials
router.post('/workflows/resolve-action', resolveAction);

// Human-in-the-Loop: poll action status (used after OTP submission)
router.get('/workflows/actions/:actionId', getActionStatus);

export default router;
