import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import { logger } from "../utils/logger";

// Maximum time (ms) a cached client can be idle before we consider it stale and reconnect.
const CLIENT_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface CachedClient {
  client: Client;
  connectedAt: number;
}

export class MCPClientService {
  private static cache: Map<string, CachedClient> = new Map();

  /**
   * Returns a live MCP client for the given base URL.
   * Reconnects if the cached client has exceeded the TTL or if the call fails.
   */
  public static async getClient(baseUrl: string): Promise<Client> {
    const cached = this.cache.get(baseUrl);
    if (cached && Date.now() - cached.connectedAt < CLIENT_TTL_MS) {
      return cached.client;
    }

    // Evict stale entry before reconnecting
    if (cached) {
      logger.info(`[MCPClient] TTL expired for ${baseUrl}. Reconnecting.`);
      this.cache.delete(baseUrl);
    }

    return this.connect(baseUrl);
  }

  private static async connect(baseUrl: string): Promise<Client> {
    logger.info(`[MCPClient] Connecting to Remote Tool: ${baseUrl}`);

    try {
      const transport = new SSEClientTransport(new URL(baseUrl));
      const client = new Client(
        { name: "Aizen-OS-Kernel", version: "1.0.0" },
        { capabilities: {} }
      );

      await client.connect(transport);
      this.cache.set(baseUrl, { client, connectedAt: Date.now() });
      return client;
    } catch (error: any) {
      logger.error(`[MCPClient] Connection failed to ${baseUrl}: ${error.message}`);
      throw new Error(`MCP Connection error: ${error.message}`);
    }
  }

  /**
   * Universal tool-calling interface for ANY MCP server.
   * Evicts and reconnects automatically on call failure.
   */
  public static async callTool(baseUrl: string, toolName: string, args: any): Promise<any> {
    let client = await this.getClient(baseUrl);
    logger.info(`[MCPClient] Executing ${toolName} on remote server.`);

    try {
      return await client.callTool({ name: toolName, arguments: args });
    } catch (error: any) {
      logger.warn(`[MCPClient] Call failed (${error.message}). Evicting and retrying once.`);
      this.cache.delete(baseUrl);
      client = await this.connect(baseUrl);
      return await client.callTool({ name: toolName, arguments: args });
    }
  }
}
