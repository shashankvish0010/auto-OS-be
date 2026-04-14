import axios from "axios";
import { S3Service } from "./s3.service";
import { logger } from "../utils/logger";
import { createHash } from "crypto";

export class MediaManagerService {
  /**
   * Ingests an external asset by downloading it, hashing it, and storing it on Aizen-OS S3.
   * This ensures that articles or videos never have broken images.
   */
  public static async ingestAsset(
    sourceUrl: string, 
    tenantId: string
  ): Promise<{ managedUrl: string; assetId: string }> {
    logger.info(`[MediaManager] Ingesting asset from: ${sourceUrl}`);

    try {
      const response = await axios.get(sourceUrl, { responseType: "arraybuffer" });
      const buffer = Buffer.from(response.data, "binary");
      const contentType = response.headers["content-type"];

      // Generate a unique asset ID based on tenant and content hash
      // This prevents duplicate uploads for the same asset
      const assetId = createHash("md5").update(buffer).digest("hex");
      const s3Key = `${tenantId}/assets/${assetId}`;

      // Upload to Durable Storage
      await S3Service.uploadBuffer(buffer, s3Key, contentType);

      // Generate a permanent (or long-lived) signed URL for the OS
      const managedUrl = await S3Service.getSignedDownloadUrl(s3Key);

      return { managedUrl, assetId };
    } catch (error: any) {
      logger.error(`[MediaManager] Failed to ingest asset ${sourceUrl}: ${error.message}`);
      throw new Error(`Media Ingestion failed: ${error.message}`);
    }
  }
}
