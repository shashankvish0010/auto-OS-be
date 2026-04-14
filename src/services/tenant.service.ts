import { logger } from '../utils/logger';
import { VaultService } from './vault.service';

const prisma = () => VaultService.getPrisma();

export class TenantService {
  /**
   * Safe initialization for development and multi-tenant environments.
   * Guarantees that the parent Tenant record exists before child records are created.
   */
  public static async ensureTenantExists(tenantId: string): Promise<void> {
    try {
      await prisma().tenant.upsert({
        where: { id: tenantId },
        update: {
            updatedAt: new Date(),
        },
        create: {
          id: tenantId,
          name: "Default OS Tenant",
          apiKeyHash: `hash-${tenantId.substring(0, 8)}`, // Mock hash for dev
          status: "ACTIVE"
        }
      });
      logger.info(`Tenant guaranteed in DB: ${tenantId}`);
    } catch (error: any) {
      logger.error(`Failed to ensure tenant ${tenantId} exists`, error);
      throw error;
    }
  }
}
