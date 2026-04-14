import { logger } from '../utils/logger';
import { VaultService } from './vault.service';
import * as BrowserbaseFactory from './browserbase.factory';
import { terminateSession } from './browserbase.factory';
import { BrowserRuntimeService } from './browser.runtime.service';
import { AuthService, AuthState } from './auth.service';
import { AdapterRegistryService } from './adapter.registry.service';

// ---------------------------------------------------------------------------
// VerifyResult — the public contract returned to callers (vault controller,
// human input service, etc.)
// ---------------------------------------------------------------------------
export type VerifyResult =
  | { status: 'VERIFIED' }
  | { status: 'OTP_REQUIRED'; actionId: string; description: string }
  | { status: 'FAILED'; reason: string }
  | { status: 'NO_CREDENTIAL' };

export class SessionVerificationService {

  // ---------------------------------------------------------------------------
  // PUBLIC: verifyAndPersistLogin
  //
  // Orchestrates the full verification flow using the state machine:
  //
  //   ACQUIRE_SESSION → OPEN_PLATFORM → STABILIZE_PAGE → DISMISS_OVERLAYS
  //   → CHECK_AUTH_STATE → (RESOLVE_LOGIN_ENTRY?) → PERFORM_LOGIN
  //   → VERIFY_AUTH → COMPLETE | OTP_REQUIRED | FAILED
  //
  // Each step is a named, independently testable call to a focused service.
  // Recovery logic is explicit (CDP retry, overlay re-dismiss) — not in prompts.
  // ---------------------------------------------------------------------------
  public static async verifyAndPersistLogin(
    tenantId: string,
    serviceName: string,
    __retryCount = 0,
  ): Promise<VerifyResult> {

    if (__retryCount > 0) {
      logger.info(`[SessionVerification] Retry attempt ${__retryCount} for ${serviceName}.`);
    }

    // ── Step 1: Resolve credentials ─────────────────────────────────────────
    const raw = await VaultService.getDecryptedCredential({ tenantId }, serviceName.toUpperCase());
    let username = '', password = '';
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        username = parsed.username || parsed.email || parsed.user  || parsed.login  || '';
        password = parsed.password || parsed.pass  || parsed.secret || '';
      } catch {
        return { status: 'FAILED', reason: 'Credential is not valid JSON.' };
      }
    }
    if (!username || !password) {
      logger.info(`[SessionVerification] No credentials stored for ${serviceName}. Skipping session creation.`);
      return { status: 'NO_CREDENTIAL' };
    }

    // ── Step 2: Resolve seedAdapter (platform roadmap) ───────────────────────
    const homepageUrl = this.resolveHomepageUrl(serviceName);
    const adapter = await AdapterRegistryService.resolve(serviceName, homepageUrl);
    logger.info(`[SessionVerification] Adapter resolved for ${serviceName}: type=${adapter.platformType}, confidence=${adapter.confidence.overall}`);

    // ── Step 3: ACQUIRE_SESSION ──────────────────────────────────────────────
    logger.info(`[SessionVerification] Starting verification for ${serviceName} at ${homepageUrl}`);
    const { session, contextId } = await BrowserbaseFactory.createSession({
      tenantId,
      keepAlive: true,
      timeout: 900,
      skipPersistentContext: true,
      userMetadata: { purpose: 'credential_verification', serviceName },
    });
    const sessionId = session.id;
    logger.info(`[SessionVerification] keepAlive session ${sessionId} created for ${serviceName}`);

    const stagehand = await BrowserbaseFactory.createStagehand({ sessionId });
    try {
      logger.info(`[SessionVerification] Live view: https://www.browserbase.com/sessions/${sessionId}`);

      // ── Step 4: OPEN_PLATFORM + STABILIZE_PAGE ───────────────────────────
      await BrowserRuntimeService.gotoAndStabilize(stagehand, homepageUrl);
      logger.info(`[SessionVerification] Page stabilized for ${serviceName}.`);

      // ── Step 5: DISMISS_OVERLAYS (deterministic + fallback) ──────────────
      // Uses seedAdapter overlay keywords so platform-specific banners are
      // matched by exact label text before involving an LLM.
      await BrowserRuntimeService.dismissOverlays(stagehand, adapter.hints.recovery.overlayKeywords);
      logger.info(`[SessionVerification] Overlay check complete for ${serviceName}.`);

      // ── Step 6: CHECK_AUTH_STATE ─────────────────────────────────────────
      const initialState = await AuthService.checkAuthState(stagehand, adapter);
      logger.info(`[SessionVerification] Auth state after page load: ${initialState}`);

      // Already logged in (persistent context reuse)
      if (initialState === AuthState.AUTHENTICATED) {
        await stagehand.close();
        await terminateSession(sessionId);
        logger.info(`[SessionVerification] ${serviceName} already authenticated. VERIFIED.`);
        return { status: 'VERIFIED' };
      }

      // Public site — no auth required
      if (initialState === AuthState.PUBLIC_PAGE) {
        await stagehand.close();
        await terminateSession(sessionId);
        logger.info(`[SessionVerification] ${serviceName} is public — no login options found. VERIFIED.`);
        return { status: 'VERIFIED' };
      }

      // ── Step 7: RESOLVE_LOGIN_ENTRY (if needed) ──────────────────────────
      if (initialState === AuthState.LOGIN_ENTRY_FOUND) {
        await AuthService.resolveLoginEntry(stagehand, serviceName, adapter);
        // Re-dismiss any overlay that appeared after navigating to the login page
        await BrowserRuntimeService.dismissOverlays(stagehand, adapter.hints.recovery.overlayKeywords);
      }
      // AuthState.LOGIN_FORM_READY or UNKNOWN → proceed directly to login

      // ── Step 8: PERFORM_LOGIN ────────────────────────────────────────────
      await AuthService.performLogin(stagehand, username, password, serviceName);

      // ── Step 9: VERIFY_AUTH ──────────────────────────────────────────────
      let authResult = await AuthService.verifyAuthenticated(stagehand);
      logger.info(`[SessionVerification] Auth result for ${serviceName}: ${authResult.state} — ${authResult.description}`);

      // ── Step 9b: RETRY on TECHNICAL_FAILURE (e.g., React input not registered) ──
      // If the error is technical (not invalid credentials), retry with
      // escalated keyboard strategy before giving up.
      if (authResult.state === AuthState.TECHNICAL_FAILURE && authResult.errorType === 'INPUT_NOT_REGISTERED') {
        logger.info(`[SessionVerification] Technical input failure detected. Retrying with escalated keyboard strategy...`);
        await AuthService.performLoginRetry(stagehand, username, password, serviceName);
        authResult = await AuthService.verifyAuthenticated(stagehand);
        logger.info(`[SessionVerification] Retry auth result for ${serviceName}: ${authResult.state} — ${authResult.description}`);
      }

      // ── Step 10: Branch on outcome ───────────────────────────────────────

      if (authResult.state === AuthState.AUTHENTICATED) {
        await stagehand.close();
        await terminateSession(sessionId);
        logger.info(`[SessionVerification] ${serviceName} login verified. VERIFIED.`);
        return { status: 'VERIFIED' };
      }

      if (authResult.state === AuthState.OTP_REQUIRED) {
        // Keep Browserbase session alive — the user must re-attach to submit OTP
        await stagehand.close();
        logger.info(`[SessionVerification] Stagehand closed (keepAlive); session ${sessionId} stays alive for OTP.`);
        const prismaClient = VaultService.getPrisma();
        const action = await prismaClient.actionRequired.create({
          data: {
            runId:            null,
            tenantId,
            browserSessionId: sessionId,
            type:             'OTP_REQUIRED',
            description:      `${serviceName} requires a verification code. Please check your email or authenticator app.`,
            fields:           { requiredFields: ['otp'], serviceName },
            status:           'PENDING',
          },
        });
        logger.info(`[SessionVerification] OTP required for ${serviceName}. ActionRequired: ${action.id}`);
        return {
          status:      'OTP_REQUIRED',
          actionId:    action.id,
          description: `${serviceName} sent a verification code to your registered email/phone. Enter it to complete login.`,
        };
      }

      if (authResult.state === AuthState.CAPTCHA_REQUIRED) {
        await stagehand.close();
        await terminateSession(sessionId);
        return { status: 'FAILED', reason: `CAPTCHA challenge detected on ${serviceName} — cannot proceed automatically.` };
      }

      // INVALID_CREDENTIALS or AUTH_FAILED or TECHNICAL_FAILURE (after retry exhausted)
      await stagehand.close();
      await terminateSession(sessionId);
      return { status: 'FAILED', reason: authResult.description };

    } catch (error: any) {
      try { await stagehand.close(); } catch { /* ignore */ }
      try { await terminateSession(sessionId); } catch { /* ignore */ }

      // CDP/WebSocket drop — recoverable with a fresh session, retry once
      const isCdpError = /CDP transport|No Page found|awaitActivePage|uninitialized.*Stagehand|socket.close|Cannot find context|Target closed|-32000/i.test(error.message);
      if (isCdpError && __retryCount < 1) {
        logger.warn(`[SessionVerification] CDP connection lost during ${serviceName} verification. Retrying with fresh session...`);
        return this.verifyAndPersistLogin(tenantId, serviceName, __retryCount + 1);
      }

      logger.error(`[SessionVerification] Login error for ${serviceName}: ${error.message}`);
      return { status: 'FAILED', reason: error.message };
    }
  }

  // ---------------------------------------------------------------------------
  // PUBLIC: submitOtpToLiveSession
  // Re-attaches to a live Browserbase session and submits the OTP code.
  // Called from HumanInputService when type === 'OTP_REQUIRED'.
  // ---------------------------------------------------------------------------
  public static async submitOtpToLiveSession(
    sessionId:   string,
    otp:         string,
    serviceName: string,
  ): Promise<'VERIFIED' | 'FAILED'> {
    logger.info(`[SessionVerification] Re-attaching to session ${sessionId} to submit OTP for ${serviceName}`);
    const stagehand = await BrowserbaseFactory.createStagehand({ sessionId, keepAlive: true });
    try {
      const authResult = await AuthService.submitOtp(stagehand, otp, serviceName);
      await stagehand.close();
      await terminateSession(sessionId);

      if (authResult.state === AuthState.AUTHENTICATED) {
        logger.info(`[SessionVerification] OTP accepted for ${serviceName}. VERIFIED.`);
        return 'VERIFIED';
      }
      logger.warn(`[SessionVerification] OTP submission failed for ${serviceName}: ${authResult.description}`);
      return 'FAILED';
    } catch (error: any) {
      logger.error(`[SessionVerification] OTP submission error: ${error.message}`);
      try { await stagehand.close(); } catch { /* ignore */ }
      await terminateSession(sessionId);
      return 'FAILED';
    }
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  /**
   * Resolves the platform homepage URL from the service name.
   * AdapterRegistryService.resolve() is then used to inject this into the adapter.
   */
  public static resolveHomepageUrl(serviceName: string): string {
    const DOMAIN_OVERRIDES: Record<string, string> = {
      'TWITTER': 'x.com',
      'X':       'x.com',
    };
    const key = serviceName.toUpperCase();
    if (DOMAIN_OVERRIDES[key]) return `https://${DOMAIN_OVERRIDES[key]}`;

    const lower = serviceName.toLowerCase().replace(/_/g, '.');
    if (lower.includes('.')) return `https://${lower}`;
    return `https://www.${lower}.com`;
  }
}

