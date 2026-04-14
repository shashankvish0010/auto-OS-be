import { DynamicTool } from "@langchain/core/tools";
import { MCPClientService } from "./mcp.client.service";
import { MediaManagerService } from "./media.manager.service";
import { logger } from "../utils/logger";

/**
 * Bridges Aizen-OS Physical Protocols (MCP, S3, Media) into LangChain Tools.
 */
export class ExecutionToolService {
  /**
   * Generates a LangChain-compatible tool for any registered MCP capability.
   */
  public static createMCPTool(baseUrl: string, toolName: string): DynamicTool {
    return new DynamicTool({
      name: toolName,
      description: `Executes the ${toolName} capability via remote MCP server at ${baseUrl}. Use this for Enterprise UIs like Google Docs, Slack, etc.`,
      func: async (argsString: string) => {
        try {
          logger.info(`[ExecutionToolService] Routing MCP Call: ${toolName}`);
          // Support both direct string and JSON-stringified args
          let args = argsString;
          try {
            args = JSON.parse(argsString);
          } catch {
            // Keep as string if not JSON
          }
          
          const result = await MCPClientService.callTool(baseUrl, toolName, args);
          return JSON.stringify(result);
        } catch (error: any) {
          logger.error(`[ExecutionToolService] MCP tool ${toolName} failed: ${error.message}`);
          throw new Error(`MCP tool ${toolName} failed: ${error.message}`);
        }
      },
    });
  }

  /**
   * Generates the standard Aizen-OS Media Ingestion tool.
   */
  public static createMediaIngestTool(tenantId: string): DynamicTool {
    return new DynamicTool({
      name: "media_manager_ingest",
      description: "Downloads an external media URL (image/video) and clones it into the Aizen-OS Managed S3 bucket for durability. Input: The public source URL.",
      func: async (sourceUrl: string) => {
        try {
          logger.info(`[ExecutionToolService] Ingesting Media: ${sourceUrl}`);
          const result = await MediaManagerService.ingestAsset(sourceUrl, tenantId);
          return JSON.stringify(result);
        } catch (error: any) {
          logger.error(`[ExecutionToolService] Media ingest failed: ${error.message}`);
          throw new Error(`Media ingest failed: ${error.message}`);
        }
      },
    });
  }
}
