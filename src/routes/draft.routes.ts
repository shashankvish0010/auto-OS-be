import { Router } from 'express';
import { createWorkflowDraft, getDraftStatus } from '../controllers/draft.controller';

const router = Router();

// Endpoint for receiving high-level user prompt and returning a validated Draft graph
router.post('/draft', createWorkflowDraft);

// Polling endpoint to check status of a background draft
router.get('/draft/:id', getDraftStatus);

export default router;
