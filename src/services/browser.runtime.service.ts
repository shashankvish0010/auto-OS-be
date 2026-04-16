import { Stagehand } from "@browserbasehq/stagehand";
import { logger } from "../utils/logger";
import * as BrowserbaseFactory from "./browserbase.factory";
import { aiProvider } from "../configs/ai.provider";

// ---------------------------------------------------------------------------
// PageState — what the deterministic runtime knows about the current page,
// without involving the LLM. Used by AuthService and RecoveryService.
// ---------------------------------------------------------------------------
export interface PageState {
  url: string;
  title: string;
  overlayPresent: boolean;
  captchaPresent: boolean;
  otpPresent: boolean;
  appReady: boolean;
}

/**
 * BROWSER RUNTIME SERVICE
 *
 * Deterministic, code-driven browser utilities that run inside the remote
 * Browserbase session. These methods do NOT call any LLM — they use
 * Playwright/CDP primitives directly.
 *
 * Principle: use code wherever possible; reserve LLM calls for genuine
 * semantic understanding (field detection, state classification).
 *
 * Method categories:
 *   Navigation   — gotoAndStabilize, reloadAndRecover
 *   Stability    — waitForDomQuiet, waitForHydration
 *   Overlays     — dismissOverlays (deterministic keyword scan → click)
 *   Detection    — capturePageState, isPageBlocked, detectCaptcha, detectOtp
 *   Lifecycle    — acquireRuntime, releaseRuntime, terminateAllSessions
 */
export class BrowserRuntimeService {

  // ---------------------------------------------------------------------------
  // NAVIGATION
  // ---------------------------------------------------------------------------

  /**
   * Navigate to `url` and wait for the page to be fully stable.
   * Combines domcontentloaded → networkidle → DOM quiet (mutation-based).
   * Returns the live Playwright page reference.
   */
  public static async gotoAndStabilize(
    stagehand: Stagehand,
    url: string,
    timeoutMs = 120_000,
    recoveryOpts?: { tenantId?: string; reloginFn?: () => Promise<void>; maxReloginAttempts?: number }
  ): Promise<any> {
    // Use robust health check and recovery
    let page: any;
    try {
      page = await this.ensureActivePage(stagehand, recoveryOpts);
    } catch (err) {
      logger.error(`[BrowserRuntime] gotoAndStabilize failed: ${err instanceof Error ? err.message : String(err)}`);
      throw err;
    }

    logger.info(`[BrowserRuntime] Navigating → ${url}`);

    // Use domcontentloaded (fast) as the primary wait, then hydration/quiet
    // as secondary signals. No hard timeout — sites load at their own pace.
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeoutMs });
    } catch (err: any) {
      // If domcontentloaded times out, try with a bare load (no waitUntil)
      // Some SPAs never fire domcontentloaded properly but the page is usable.
      if (/timed? ?out/i.test(err.message)) {
        logger.warn(`[BrowserRuntime] domcontentloaded timed out for ${url}. Attempting bare navigation...`);
        try {
          await page.goto(url, { waitUntil: 'load', timeoutMs });
        } catch {
          // Last resort — the page may still be partially loaded and usable
          logger.warn(`[BrowserRuntime] Bare navigation also timed out for ${url}. Proceeding with current state.`);
        }
      } else {
        throw err; // non-timeout errors (net::ERR_*, etc.) should propagate
      }
    }

    await this.waitForHydration(page);
    await this.waitForDomQuiet(page);

    return page;
  }

    /**
   * Ensures there is a valid active page in the Stagehand context.
   * If not, attempts to recover the session or escalate.
   * Returns the active page or throws after recovery attempts fail.
   */
  public static async ensureActivePage(
    stagehand: Stagehand,
    recoveryOpts?: { tenantId?: string; reloginFn?: () => Promise<void>; maxReloginAttempts?: number }
  ): Promise<any> {
    let page = stagehand.context.activePage() ?? stagehand.context.pages()[0];
    if (page) return page;
    logger.warn('[BrowserRuntime] No active page detected. Attempting session recovery...');
    // Try to reload the session/page (simple recovery)
    try {
      // Use the correct page.reload() method per Stagehand/Browserbase docs
      const pages = stagehand.context.pages();
      if (pages.length > 0 && typeof pages[0].reload === 'function') {
        await pages[0].reload();
        page = stagehand.context.activePage() ?? stagehand.context.pages()[0];
        if (page) {
          logger.info('[BrowserRuntime] Session/page recovered via reload.');
          return page;
        }
      }
    } catch (err) {
      logger.warn(`[BrowserRuntime] Reload recovery failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    // Optionally, try to re-login if a relogin function is provided, with retries
    if (recoveryOpts?.reloginFn) {
      const maxAttempts = recoveryOpts.maxReloginAttempts ?? 2;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          logger.info(`[BrowserRuntime] Attempting re-login as part of session recovery (attempt ${attempt}/${maxAttempts})...`);
          await recoveryOpts.reloginFn();
          page = stagehand.context.activePage() ?? stagehand.context.pages()[0];
          if (page) {
            logger.info('[BrowserRuntime] Session/page recovered via re-login.');
            return page;
          }
        } catch (err) {
          logger.warn(`[BrowserRuntime] Re-login recovery attempt ${attempt} failed: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }
    // As a last resort, escalate
    throw new Error('[BrowserRuntime] Unable to recover active page/session after all attempts.');
  }

  /**
   * Reload the current page and re-stabilize. Used as a first-line recovery
   * action when the page state is indeterminate.
   */
  public static async reloadAndRecover(
    stagehand: Stagehand,
    timeoutMs = 120_000,
    recoveryOpts?: { tenantId?: string; reloginFn?: () => Promise<void>; maxReloginAttempts?: number }
  ): Promise<any> {
    // Use robust health check and recovery
    let page: any;
    try {
      page = await this.ensureActivePage(stagehand, recoveryOpts);
    } catch (err) {
      logger.error(`[BrowserRuntime] reloadAndRecover failed: ${err instanceof Error ? err.message : String(err)}`);
      throw err;
    }

    logger.info(`[BrowserRuntime] Reloading page for recovery...`);
    try {
      await page.reload({ waitUntil: 'domcontentloaded', timeoutMs });
    } catch (err: any) {
      if (/timed? ?out/i.test(err.message)) {
        logger.warn(`[BrowserRuntime] Reload timed out. Proceeding with current state.`);
      } else {
        throw err;
      }
    }
    await this.waitForHydration(page);
    await this.waitForDomQuiet(page);
    return page;
  }

  // ---------------------------------------------------------------------------
  // STABILITY
  // ---------------------------------------------------------------------------

  /**
   * Waits for networkidle (XHR/fetch graph quiet) — the primary SPA hydration
   * signal. Times out gracefully for sites with perpetual polling (analytics,
   * SSE, WebSocket) — non-fatal.
   */
  public static async waitForHydration(page: any, timeoutMs = 60_000): Promise<void> {
    try {
      await page.waitForLoadState('networkidle', timeoutMs);
    } catch {
      // Sites with persistent connections never reach networkidle. Safe to continue.
    }
  }

  /**
   * Waits until the DOM stops mutating for `quietMs` milliseconds.
   * Hard cap: `hardCapMs`. Self-adjusting — fast pages finish in ~2s.
   *
   * This catches late-rendering elements that networkidle misses:
   * skeleton→content swaps, auth-state-driven header updates, lazy hydration.
   */
  public static async waitForDomQuiet(
    page: any,
    quietMs = 2000,
    hardCapMs = 15000,
  ): Promise<void> {
    try {
      await page.evaluate(
        ({ quiet, cap }: { quiet: number; cap: number }) => {
          return new Promise<void>((resolve) => {
            let timer: ReturnType<typeof setTimeout>;
            const observer = new MutationObserver(() => {
              clearTimeout(timer);
              timer = setTimeout(() => { observer.disconnect(); resolve(); }, quiet);
            });
            observer.observe(document.body, { childList: true, subtree: true, attributes: true });
            // Start the quiet-period timer immediately (resolves fast for stable pages)
            timer = setTimeout(() => { observer.disconnect(); resolve(); }, quiet);
            // Hard cap — never block longer than this
            setTimeout(() => { observer.disconnect(); resolve(); }, cap);
          });
        },
        { quiet: quietMs, cap: hardCapMs },
      );
    } catch {
      // evaluate() can fail on strict CSP pages — non-critical
    }
  }

  // ---------------------------------------------------------------------------
  // OVERLAY DISMISSAL
  // ---------------------------------------------------------------------------

  /**
   * Deterministic overlay dismissal.
   *
   * Strategy (code-first, no LLM):
   * 1. Scan the DOM for visible elements whose text matches known dismiss labels.
   * 2. Click the first match found.
   * 3. Wait 800ms for animation to complete.
   * 4. Repeat up to `maxDismissals` times (handles stacked modals).
   *
   * If no deterministic match is found, falls back to a targeted Stagehand
   * agent call — one narrow task, max 3 steps, so it can't go off-script.
   *
   * @param overlayKeywords Optional extra keywords from the platform seedAdapter
   */
  public static async dismissOverlays(
    stagehand: Stagehand,
    overlayKeywords: string[] = [],
    recoveryOpts?: { tenantId?: string; reloginFn?: () => Promise<void>; maxReloginAttempts?: number }
  ): Promise<boolean> {

    // Use robust health check and recovery
    let page: any;
    try {
      page = await this.ensureActivePage(stagehand, recoveryOpts);
    } catch (err) {
      logger.error(`[BrowserRuntime] Overlay dismissal failed: ${err instanceof Error ? err.message : String(err)}`);
      return false;
    }

    // Universal dismiss signals + platform-specific ones from seedAdapter
    const dismissLabels = [
      'close', 'dismiss', 'no thanks', 'skip', 'maybe later',
      'got it', 'not now', 'continue', 'accept', 'ok', 'okay',
      ...overlayKeywords,
    ].map(l => l.toLowerCase());

    let dismissed = false;
    const maxDismissals = 3;

    for (let pass = 0; pass < maxDismissals; pass++) {
      // --- Deterministic pass: scan visible text elements ---
      let clicked: boolean;
      try {
        clicked = await page.evaluate((labels: string[]) => {
          const candidates = Array.from(
            document.querySelectorAll('button, [role="button"], a, [aria-label]'),
          ) as HTMLElement[];

          for (const el of candidates) {
            if (!el.offsetParent) continue; // hidden element
            const text = (el.textContent ?? '').trim().toLowerCase();
            const aria = (el.getAttribute('aria-label') ?? '').toLowerCase();
            if (labels.some(l => text === l || aria === l)) {
              (el as HTMLElement).click();
              return true;
            }
          }

          // Also look for ✕ / × close buttons by aria-label or role=dialog close
          const closeBtn = document.querySelector<HTMLElement>(
            '[aria-label="Close"], [aria-label="close"], [aria-label="Dismiss"], ' +
            'dialog button, [role="dialog"] button, [role="alertdialog"] button',
          );
          if (closeBtn && closeBtn.offsetParent) {
            closeBtn.click();
            return true;
          }

          return false;
        }, dismissLabels);
      } catch (err: any) {
        // Context can drop if the click triggered a navigation — non-fatal
        logger.warn(`[BrowserRuntime] Overlay evaluate failed (pass ${pass + 1}): ${err.message}`);
        break;
      }

      if (clicked) {
        dismissed = true;
        logger.info(`[BrowserRuntime] Overlay dismissed (pass ${pass + 1}).`);
        // Wait for dismiss animation. If the page context dropped (the click
        // triggered a navigation), the next pass will simply break out.
        try { await new Promise(r => setTimeout(r, 800)); } catch { /* ok */ }
        continue;
      }

      // --- Stagehand fallback for visually rendered overlays (canvas, shadow DOM) ---
      if (pass === 0) {
        try {
          const agent = stagehand.agent({ mode: 'dom', model: aiProvider.modelName });
          const result = await agent.execute({
            instruction:
              'If a promotional banner, pop-up, cookie consent dialog, or modal overlay ' +
              'is visible on the page, click its close button (X, Close, No thanks, Dismiss, Skip). ' +
              'If no overlay is visible, do nothing and stop immediately.',
            maxSteps: 3,
            highlightCursor: false,
          });
          if (result.success) {
            dismissed = true;
            logger.info(`[BrowserRuntime] Overlay dismissed via Stagehand fallback.`);
            await new Promise(r => setTimeout(r, 800));
          }
        } catch (err: any) {
          // Context drop or agent failure — non-critical, proceed
          logger.warn(`[BrowserRuntime] Stagehand overlay fallback failed: ${err.message}`);
        }
      }

      break; // No overlay found this pass — done
    }

    return dismissed;
  }

  // ---------------------------------------------------------------------------
  // PAGE STATE DETECTION
  // ---------------------------------------------------------------------------

  /**
   * Captures a lightweight snapshot of page state using pure DOM evaluation.
   * No LLM involved — used by AuthService to gate state transitions.
   */
  public static async capturePageState(stagehand: Stagehand): Promise<PageState> {
    let page: any;
    try {
      page = await this.ensureActivePage(stagehand);
    } catch (err) {
      logger.error(`[BrowserRuntime] capturePageState failed: ${err instanceof Error ? err.message : String(err)}`);
      return { url: '', title: '', overlayPresent: false, captchaPresent: false, otpPresent: false, appReady: false };
    }

    const state = await page.evaluate(() => {
      const text = (document.body?.innerText ?? '').toLowerCase();
      const hasDialog = !!document.querySelector('[role="dialog"], [role="alertdialog"], .modal, .popup, .overlay');
      const hasCaptcha = text.includes('captcha') || !!document.querySelector('iframe[src*="recaptcha"], iframe[src*="hcaptcha"], .cf-challenge');
      const hasOtp = text.includes('verification code') || text.includes('one-time') || text.includes('enter the code') || !!document.querySelector('input[autocomplete="one-time-code"]');
      const ready = document.readyState === 'complete';

      return {
        url: window.location.href,
        title: document.title,
        overlayPresent: hasDialog,
        captchaPresent: hasCaptcha,
        otpPresent: hasOtp,
        appReady: ready,
      };
    });

    return state;
  }

  /**
   * Returns true if the page is completely blocked (CAPTCHA, hard anti-bot wall).
   */
  public static async isPageBlocked(stagehand: Stagehand): Promise<boolean> {
    // Use robust health check and recovery
    try {
      const state = await this.capturePageState(stagehand);
      return state.captchaPresent;
    } catch (err) {
      logger.error(`[BrowserRuntime] isPageBlocked failed: ${err instanceof Error ? err.message : String(err)}`);
      return false;
    }
  }

  /**
   * Returns true if a CAPTCHA challenge is present on the page.
   */
  public static async detectCaptcha(stagehand: Stagehand): Promise<boolean> {
    // Use robust health check and recovery
    try {
      const state = await this.capturePageState(stagehand);
      return state.captchaPresent;
    } catch (err) {
      logger.error(`[BrowserRuntime] detectCaptcha failed: ${err instanceof Error ? err.message : String(err)}`);
      return false;
    }
  }

  /**
   * Returns true if an OTP / 2FA input appears to be present.
   */
  public static async detectOtp(stagehand: Stagehand): Promise<boolean> {
    // Use robust health check and recovery
    try {
      const state = await this.capturePageState(stagehand);
      return state.otpPresent;
    } catch (err) {
      logger.error(`[BrowserRuntime] detectOtp failed: ${err instanceof Error ? err.message : String(err)}`);
      return false;
    }
  }

  // ---------------------------------------------------------------------------
  // LIFECYCLE
  // ---------------------------------------------------------------------------

  // --- Global Tenant Lock to prevent parallel session stealing ---
  private static tenantLocks = new Map<string, Promise<void>>();

  private static async acquireTenantLock(tenantId: string): Promise<() => void> {
    const existing = this.tenantLocks.get(tenantId) || Promise.resolve();
    let release: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.tenantLocks.set(tenantId, existing.then(() => next));
    await existing;
    return () => release!();
  }

  /**
   * Acquires a Stagehand instance with a persistent or fresh Browserbase session.
   * Retries init up to 3 times with exponential backoff + jitter.
   * Includes a global tenant lock to prevent parallel nodes from stealing sessions.
   */
  public static async acquireRuntime(
    tenantId: string,
    _state?: Record<string, unknown>,
    llmModel: string = aiProvider.modelName,
  ): Promise<{ stagehand: Stagehand; sessionId: string; contextId: string; releaseLock: () => void }> {
    // 1. Acquire the lock for this tenant to avoid session stealing
    const releaseLock = await this.acquireTenantLock(tenantId);
    
    try {
      const result = await BrowserbaseFactory.createSession({ tenantId });
      const sessionId = result.session.id;
      const contextId = result.contextId;

      const MAX_INIT_RETRIES = 3;
      let lastError: any;
      for (let attempt = 0; attempt <= MAX_INIT_RETRIES; attempt++) {
        try {
          const stagehand = await BrowserbaseFactory.createStagehand({ sessionId, llmModel });
          return { stagehand, sessionId, contextId, releaseLock };
        } catch (error: any) {
          lastError = error;
          logger.warn(`[BrowserRuntime] Stagehand init attempt ${attempt + 1}/${MAX_INIT_RETRIES + 1} failed: ${error.message}`);
          if (attempt < MAX_INIT_RETRIES) {
            const baseDelay = 1000 * Math.pow(2, attempt);
            const jitter = Math.random() * 1000;
            await new Promise(r => setTimeout(r, baseDelay + jitter));
          }
        }
      }
      throw new Error(`Failed to initialize Stagehand after ${MAX_INIT_RETRIES + 1} attempts: ${lastError?.message}`);
    } catch (err: any) {
      releaseLock(); // Must release if acquisition fails before returning
      throw err;
    }
  }

  /**
   * Safe cleanup. Closes the Stagehand client; optionally terminates the
   * Browserbase session server-side (do NOT terminate keepAlive sessions).
   */
  public static async releaseRuntime(
    stagehand: Stagehand | null,
    terminateSession = false,
  ): Promise<void> {
    if (!stagehand) return;
    try {
      await stagehand.close();
      logger.info(`[BrowserRuntime] Stagehand client closed.`);
      if (terminateSession) {
        const sessionId = stagehand.browserbaseSessionID;
        if (sessionId) await BrowserbaseFactory.terminateSession(sessionId);
      }
    } catch (err: any) {
      logger.error(`[BrowserRuntime] Cleanup failed: ${err.message}`);
    }
  }

  /** Terminates all tracked active sessions — called during graceful shutdown. */
  public static async terminateAllSessions(): Promise<void> {
    await BrowserbaseFactory.terminateAllSessions();
  }
}
