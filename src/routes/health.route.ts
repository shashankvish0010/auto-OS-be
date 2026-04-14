import { Router } from 'express';
import { HealthController } from '../controllers/health.controller';
import { HealthService } from '../services/health.service';

const router = Router();

// Dependency Injection
const healthService = new HealthService();
const healthController = new HealthController(healthService);

router.get('/', healthController.getHealth);

export default router;
