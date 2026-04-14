import { logger } from '../utils/logger';
import { VaultService } from './vault.service';

export interface MCPConfig {
  baseUrl: string;
  authorization?: string;
  allowedActions: string[];
}

const prisma = () => VaultService.getPrisma();

export class MCPToolRegistryService {
  /**
   * Registers a new MCP Tool or REST API for a specific tenant.
   * This limits agents to only know about configured capabilities.
   */
  public static async registerTool(
    tenantId: string,
    name: string,
    type: 'MCP' | 'REST_API' | 'BROWSER',
    configJson: MCPConfig,
    capabilityTags: string[]
  ) {
    logger.info(`Registering Tool ${name} for Tenant ${tenantId}`);

    // Abstract creation with Prisma
    return await prisma().toolRegistry.create({
      data: {
        tenantId,
        name,
        type,
        configJson: configJson as any,
        capabilityMaps: {
          create: capabilityTags.map(tag => ({ capabilityTag: tag }))
        }
      },
      include: {
        capabilityMaps: true
      }
    });
  }

  /**
   * Look up configured Tools by required capabilities (e.g., 'image_generation').
   */
  public static async getToolsByCapability(tenantId: string, capabilityTag: string) {
    return await prisma().toolRegistry.findMany({
      where: {
        tenantId,
        capabilityMaps: {
          some: { capabilityTag }
        }
      }
    });
  }

  /**
   * Automates the provisioning of a System Browser tool for any tenant.
   * This is required so the resolution engine can return a valid toolId for browser tasks.
   */
  public static async getOrCreateSystemBrowserTool(tenantId: string) {
    const existing = await prisma().toolRegistry.findFirst({
        where: { tenantId, type: 'BROWSER', name: 'Browser_Fallback' }
    });

    if (existing) return existing;

    logger.info(`Auto-provisioning System Browser Tool for Tenant ${tenantId}`);
    return await prisma().toolRegistry.create({
        data: {
            tenantId,
            name: 'Browser_Fallback',
            type: 'BROWSER',
            configJson: { description: "Autonomous OS Browser Kernel" } as any,
        }
    });
  }

  /**
   * Fetches the entire "System Manual" for a tenant.
   * Returns a unique list of all capability tags currently registered for them.
   */
  public static async getTenantCapabilities(tenantId: string): Promise<string[]> {
    const maps = await prisma().capabilityMap.findMany({
      where: {
        tool: { tenantId }
      },
      select: { capabilityTag: true }
    });

    const registered = maps.map(m => m.capabilityTag);
    
    // AIZEN OS CORE STANDARDS (Capabilities the system SHOULD always have or want)
    const systemStandards = [
      'media_manager_ingest',
      'media_manager_search',
      'google_docs_write',
      'google_docs_read',
      'slack_post_message',
      'email_send_outbound'
    ];

    // Deduplicate and return
    return Array.from(new Set([...registered, ...systemStandards]));
  }
}
