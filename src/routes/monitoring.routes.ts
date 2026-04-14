import { Router } from 'express';
import { getRunStatus, getRunAssets, getRunOutput, listAllOutputs } from '../controllers/monitoring.controller';

const router = Router();

// Endpoint for all intelligence outputs (dashboard)
router.get('/outputs', listAllOutputs);

// Endpoint for overall run status and progress
router.get('/:runId/status', getRunStatus);

// Endpoint for run outputs and external asset links
router.get('/:runId/assets', getRunAssets);

// Endpoint for the final JSON intelligence output
router.get('/:runId/output', getRunOutput);

export default router;
