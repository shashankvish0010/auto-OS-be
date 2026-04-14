import { Request, Response, NextFunction } from 'express';
import { HealthService } from '../services/health.service';

export class HealthController {
  private healthService: HealthService;

  constructor(healthService: HealthService) {
    this.healthService = healthService;
  }

  public getHealth = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const health = await this.healthService.getHealthStatus();
      res.status(200).json({
        status: 'success',
        data: health,
      });
    } catch (error) {
      next(error);
    }
  };
}
