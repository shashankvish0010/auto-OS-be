import { HealthStatus } from '../interfaces/health.interface';

export class HealthService {
  public async getHealthStatus(): Promise<HealthStatus> {
    return {
      status: 'UP',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    };
  }
}
