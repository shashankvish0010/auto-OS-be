import { Stagehand, LogLine } from "@browserbasehq/stagehand";
import Browserbase from "@browserbasehq/sdk";
import { logger } from "../utils/logger";
import { VaultService } from "./vault.service";
import { aiProvider } from "../configs/ai.provider";

/**
 * Centralized Browserbase/Stagehand factory.
 * All session creation, Stagehand initialization, and lifecycle management
 * flows through this single module to enforce consistent configuration.
 */

// Track active sessions for crash cleanup (used by graceful shutdown in server.ts)
export const activeSessions = new Set<string>();

// Lazy Browserbase SDK singleton
let _bb: Browserbase | null = null;

function getBb(): Browserbase {
  if (!_bb) {
    if (!process.env.BROWSERBASE_API_KEY) {
      throw new Error('[BrowserbaseFactory] BROWSERBASE_API_KEY is required but not set.');
    }
    _bb = new Browserbase({ apiKey: process.env.BROWSERBASE_API_KEY });
  }
  return _bb;
}

export interface CreateSessionOptions {
  tenantId: string;
  keepAlive?: boolean;
  timeout?: number;
  skipPersistentContext?: boolean;
  userMetadata?: Record<string, string>;
}

export interface SessionResult {
  session: { id: string };
  contextId: string;
}

/**
 * Creates a Browserbase session with consistent best-practice settings.
 * Resolves or creates a persistent context for the tenant.
 */
const SESSION_CREATE_MAX_RETRIES = 2;

export async function createSession(opts: CreateSessionOptions): Promise<SessionResult> {
  const { tenantId, keepAlive = false, timeout, skipPersistentContext = false, userMetadata = {} } = opts;
  const prisma = VaultService.getPrisma();
  const bb = getBb();

  // Resolve persistent context (skipped for verification sessions that need a clean slate)
  let contextId: string | undefined;
  if (!skipPersistentContext) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { browserContextId: true },
    });

    contextId = tenant?.browserContextId ?? undefined;
    if (!contextId) {
      logger.info(`[BrowserbaseFactory] No context for tenant ${tenantId}. Creating new persistent context.`);
      const newCtx = await bb.contexts.create();
      contextId = newCtx.id;
      await prisma.tenant.update({
        where: { id: tenantId },
        data: { browserContextId: contextId },
      });
    }
  } else {
    logger.info(`[BrowserbaseFactory] Skipping persistent context for tenant ${tenantId} (skipPersistentContext=true).`);
  }

  // Retry session creation on transient Browserbase API errors
  let lastError: any;
  for (let attempt = 0; attempt <= SESSION_CREATE_MAX_RETRIES; attempt++) {
    try {
      const browserSettings: any = {
        blockAds: true,
        solveCaptchas: true,
        recordSession: true,
        logSession: true,
      };
      if (contextId) {
        browserSettings.context = { id: contextId, persist: true };
      }

      const session = await bb.sessions.create({
        projectId: process.env.BROWSERBASE_PROJECT_ID,
        proxies: true,
        keepAlive,
        ...(timeout != null && { timeout }),
        browserSettings,
        userMetadata: { tenantId, ...userMetadata },
      });

      activeSessions.add(session.id);
      logger.info(`[BrowserbaseFactory] Session ${session.id} created for tenant ${tenantId} (context: ${contextId}).`);

      return { session: { id: session.id }, contextId: contextId ?? '' };
    } catch (err: any) {
      lastError = err;
      logger.warn(`[BrowserbaseFactory] Session creation attempt ${attempt + 1} failed: ${err.message}`);
      if (attempt < SESSION_CREATE_MAX_RETRIES) {
        await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

export interface CreateStagehandOptions {
  sessionId: string;
  llmModel?: string;
  keepAlive?: boolean;
}

/**
 * Creates and initializes a Stagehand instance with consistent configuration.
 */
export async function createStagehand(opts: CreateStagehandOptions): Promise<Stagehand> {
  const { sessionId, llmModel, keepAlive = false } = opts;

  // Fall back to the centralized AI provider when no override is passed.
  const resolvedModel = llmModel ?? aiProvider.modelName;
  const resolvedApiKey = aiProvider.apiKey;

  const stagehand = new Stagehand({
    env: "BROWSERBASE",
    apiKey: process.env.BROWSERBASE_API_KEY!,
    projectId: process.env.BROWSERBASE_PROJECT_ID!,
    model: {
      modelName: resolvedModel,
      apiKey: resolvedApiKey,
    },
    browserbaseSessionID: sessionId,
    keepAlive,
    experimental: false, // Use stable mode for production reliability
    logger: (logLine: LogLine) => {
      // Scale up to level 2 to capture selector attempts/errors
      if (logLine.level !== undefined && logLine.level <= 2) {
        logger.info(`[Stagehand:${logLine.category}] ${logLine.message}`);
      }
    },
  });

  await stagehand.init();

  // Listen for CAPTCHA solving events (Browserbase auto-solves, 5-30s)
  const page = stagehand.context.activePage() ?? stagehand.context.pages()[0];
  if (page) {
    page.on("console", (msg: any) => {
      const text = typeof msg.text === "function" ? msg.text() : String(msg);
      if (text.includes("browserbase-solving-started")) {
        logger.info(`[BrowserbaseFactory] CAPTCHA solving started on session ${sessionId}.`);
      }
      if (text.includes("browserbase-solving-finished")) {
        logger.info(`[BrowserbaseFactory] CAPTCHA solving finished on session ${sessionId}.`);
      }
    });
  }

  logger.info(`[BrowserbaseFactory] Stagehand initialized for session ${sessionId} (model: ${resolvedModel}).`);
  return stagehand;
}

/**
 * Terminates a specific Browserbase session.
 */
export async function terminateSession(sessionId: string): Promise<void> {
  try {
    await getBb().sessions.update(sessionId, { status: "REQUEST_RELEASE" });
    activeSessions.delete(sessionId);
    logger.info(`[BrowserbaseFactory] Session ${sessionId} terminated.`);
  } catch (err: any) {
    logger.warn(`[BrowserbaseFactory] Failed to terminate session ${sessionId}: ${err.message}`);
  }
}

/**
 * Terminates all tracked sessions. Called during graceful shutdown.
 */
export async function terminateAllSessions(): Promise<void> {
  if (activeSessions.size === 0) return;
  logger.info(`[BrowserbaseFactory] Graceful shutdown: terminating ${activeSessions.size} active session(s).`);
  const promises = [...activeSessions].map((sid) => terminateSession(sid));
  await Promise.allSettled(promises);
  activeSessions.clear();
}

/**
 * Checks if a session is still running. Returns false for terminated/errored sessions.
 */
export async function isSessionAlive(sessionId: string): Promise<boolean> {
  try {
    const session = await getBb().sessions.retrieve(sessionId);
    return session.status === "RUNNING";
  } catch {
    return false;
  }
}
