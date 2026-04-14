import { Router } from 'express';
import { launchWorkflow } from '../controllers/orchestration.controller';

const router = Router();

// POST /api/v1/orchestrate/run
router.post('/run', launchWorkflow);

export default router;
