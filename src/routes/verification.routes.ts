import { Router } from 'express';
import { verifyWorkflow, launchWorkflow } from '../controllers/verification.controller';

const router = Router();

// Endpoint for statically verifying the OS topology
router.post('/verify', verifyWorkflow);

// Endpoint for launching verified drafts
router.post('/launch', launchWorkflow);

export default router;
