import crypto from 'crypto';
import { PrismaClient } from '@prisma/client';
import { TenantContext } from '../interfaces/schemas';
import { logger } from '../utils/logger'; // Assumed Winston logger imported

// Use a lazy-loaded prisma singleton to prevent indexing side-effects
let _prisma: PrismaClient | null = null;

// Must be set as a 32-byte hex string in the environment.
// Never falls back — data encrypted with a random key is unrecoverable after restart.
if (!process.env.VAULT_ENCRYPTION_KEY) {
  throw new Error('[VaultService] VAULT_ENCRYPTION_KEY environment variable is required but not set.');
}
const ENCRYPTION_KEY = process.env.VAULT_ENCRYPTION_KEY;

export class VaultService {
  /**
   * Lazily initializes and returns the PrismaClient instance.
   * This prevented Trigger.dev CLI indexing crashes.
   */
  public static getPrisma() {
    if (!_prisma) {
      _prisma = new PrismaClient({
        log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
        // Explicitly limit pool size for production stability in serverless/worker environments
      });
    }
    return _prisma;
  }

  /**
   * Encrypts a raw plain text string (credential, token, password) with AES-256-GCM.
   * Returns a payload containing the iv, authTag, and ciphertext.
   */
  public static encrypt(plainText: string): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(ENCRYPTION_KEY), iv);

    let encrypted = cipher.update(plainText, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');

    const payload = {
      iv: iv.toString('hex'),
      encrypted,
      authTag,
    };

    return Buffer.from(JSON.stringify(payload)).toString('base64');
  }

  /**
   * Decrypts an AES-256-GCM encrypted payload back into plaintext.
   * @throws Error if authentication tag validation fails.
   */
  public static decrypt(encryptedPayloadBase64: string): string {
    const parsed = JSON.parse(Buffer.from(encryptedPayloadBase64, 'base64').toString('utf8'));

    const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(ENCRYPTION_KEY), Buffer.from(parsed.iv, 'hex'));
    decipher.setAuthTag(Buffer.from(parsed.authTag, 'hex'));

    let decrypted = decipher.update(parsed.encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  }

  /**
   * Securely saves or updates a credential for a specific tenant and service.
   * @param ctx - The tenant context enforcing isolation
   * @param serviceName - The service identifier (e.g. "LINKEDIN")
   * @param rawCredential - The plaintext credential
   */
  public static async storeCredential(ctx: TenantContext, serviceName: string, rawCredential: string) {
    // Encrypt the credential *before* storing to DB
    const encryptedPayload = this.encrypt(rawCredential);

    const credential = await VaultService.getPrisma().vaultCredential.upsert({
      where: {
        tenantId_serviceName: {
          tenantId: ctx.tenantId,
          serviceName,
        },
      },
      update: {
        encryptedPayload,
      },
      create: {
        tenantId: ctx.tenantId,
        serviceName,
        encryptedPayload,
      },
    });

    logger.info(`Vault stored credential for service ${serviceName}`, { tenantId: ctx.tenantId });
    return { id: credential.id, serviceName };
  }

  /**
   * Retrieves and decrypts a credential inline.
   * NOTE: This method should ONLY be called from a trusted, deterministic code path
   * isolated from LLM prompt injections (e.g. Temporal Activity invoking Playwright).
   */
  public static async getDecryptedCredential(ctx: TenantContext, serviceName: string): Promise<string | null> {
    const record = await VaultService.getPrisma().vaultCredential.findUnique({
      where: {
        tenantId_serviceName: {
          tenantId: ctx.tenantId,
          serviceName,
        },
      },
    });

    if (!record) {
      logger.warn(`Vault miss for service ${serviceName}`, { tenantId: ctx.tenantId });
      return null;
    }

    // Decrypt on the fly
    const rawValue = this.decrypt(record.encryptedPayload);

    // Audit Log: Record securely that decryption occurred
    logger.info(`Vault Decryption Triggered for service ${serviceName}`, { tenantId: ctx.tenantId });

    return rawValue;
  }
}
