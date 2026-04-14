import { Router } from 'express';
import { createWorkflowDraft } from '../controllers/draft.controller';

const router = Router();

// Endpoint for receiving high-level user prompt and returning a validated Draft graph
router.post('/draft', createWorkflowDraft);

export default router;
