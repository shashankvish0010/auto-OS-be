import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { logger } from "../utils/logger";

export class S3Service {
  private static client: S3Client;
  private static bucketName: string;

  private static init() {
    if (!this.client) {
      this.client = new S3Client({
        region: process.env.AWS_S3_REGION || "us-east-1",
        credentials: {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
        },
      });
      this.bucketName = process.env.AWS_S3_BUCKET || "aizen-os-media";
    }
  }

  /**
   * Uploads a raw buffer to the Aizen Managed Bucket.
   */
  public static async uploadBuffer(
    buffer: Buffer,
    key: string,
    contentType: string = "image/png"
  ): Promise<string> {
    this.init();
    logger.info(`[S3Service] Uploading asset: ${key}`);

    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    });

    await this.client.send(command);
    return `s3://${this.bucketName}/${key}`;
  }

  /**
   * Generates a signed URL for a private asset.
   * Default expiration is 24 hours for article sustainability.
   */
  public static async getSignedDownloadUrl(key: string): Promise<string> {
    this.init();
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: key,
    });

    return await getSignedUrl(this.client, command, { expiresIn: 86400 });
  }

  /**
   * Uploads a buffer and immediately returns a pre-signed HTTPS download URL.
   * Use this when the URL needs to be passed to an external service or LLM.
   * Default expiry: 24 hours.
   */
  public static async uploadBufferAndGetSignedUrl(
    buffer: Buffer,
    key: string,
    contentType: string = 'image/png',
    expiresIn: number = 86400
  ): Promise<string> {
    await this.uploadBuffer(buffer, key, contentType);
    return this.getSignedDownloadUrl(key);
  }
}
