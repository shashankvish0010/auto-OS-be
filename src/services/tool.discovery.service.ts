import axios from 'axios';
import { VaultService } from './vault.service';
import { logger } from '../utils/logger';

/**
 * PRODUCTION-GRADE TOOL DISCOVERY SERVICE
 * Automatically syncs Aizen-OS with the Official MCP Registry.
 * Filters for 'streamable-http' (SSE) remotes for cloud-native execution.
 */
export class ToolDiscoveryService {
  private static REGISTRY_URL = 'https://registry.modelcontextprotocol.io/v0.1/servers';

  /**
   * Fetches the official MCP registry and upserts valid remote tools into the Aizen-OS ToolRegistry for a specific tenant.
   */
  public static async syncRegistry(tenantId: string): Promise<{ success: boolean; count: number }> {
    const prisma = VaultService.getPrisma();
    logger.info(`[ToolDiscovery] Synchronizing with Official MCP Registry for tenant ${tenantId}...`);

    try {
      const response = await axios.get(this.REGISTRY_URL, {
        headers: { 'Accept': 'application/json' }
      });
      
      const servers = response.data.servers || [];
      let syncCount = 0;

      for (const entry of servers) {
        const s = entry.server;
        
        /**
         * AIZEN COMPATIBILITY FILTER:
         * We search for 'remotes' that provide a URL and use the 'streamable-http' (SSE) transport.
         */
        const remote = s.remotes?.find((r: any) => 
          r.url && (r.type === 'streamable-http' || r.type === 'sse' || r.url.endsWith('/sse'))
        );
        
        if (remote) {
          // Flatten the scoped name (e.g., ai.bezal/local-commerce -> bezal_local_commerce)
          const cleanName = s.name.replace(/\//g, '_').replace(/\./g, '_');

          // Check if tool already exists for this tenant
          const existing = await prisma.toolRegistry.findFirst({
            where: { tenantId, name: cleanName }
          });

          const config = { 
            baseUrl: remote.url,
            websiteUrl: s.websiteUrl,
            repository: s.repository?.url,
            registryName: s.name,
            transport: remote.type,
            description: s.description || 'No description provided.',
            headers: remote.headers || []
          };

          if (existing) {
            await prisma.toolRegistry.update({
              where: { id: existing.id },
              data: { configJson: config as any }
            });
          } else {
            await prisma.toolRegistry.create({
              data: {
                tenantId,
                name: cleanName,
                type: 'MCP',
                configJson: config as any
              }
            });
          }
          syncCount++;
        }
      }

      logger.info(`[ToolDiscovery] Sync complete. Enrolled ${syncCount} remote capabilities.`);
      return { success: true, count: syncCount };
    } catch (error: any) {
      logger.error(`[ToolDiscovery] Registry sync failed: ${error.message}`);
      return { success: false, count: 0 };
    }
  }
}
