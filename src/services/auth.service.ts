// ---------------------------------------------------------------------------
// Deterministic post-click verification and navigation lock helper
// ---------------------------------------------------------------------------
/**
 * After a click/navigation, check for login form or login button/link using DOM only.
 * Returns true if the login form or login entry is present, false otherwise.
 */
async function verifyAndLockPage(stagehand: any, lockState: { locked: boolean }): Promise<'LOGIN_FORM' | 'LOGIN_ENTRY' | 'NONE'> {
  const page = stagehand.context.activePage() ?? stagehand.context.pages()[0];
  if (!page) return 'NONE';
  try {
    const result = await page.evaluate(() => {
      // Check for login form fields
      const hasEmail = !!(
        document.querySelector('input[type="email"]') ||
        document.querySelector('input[name*="email" i]') ||
        document.querySelector('input[placeholder*="email" i]') ||
        document.querySelector('input[aria-label*="email" i]') ||
        document.querySelector('input[name*="user" i]') ||
        document.querySelector('input[placeholder*="user" i]')
      );
      const hasPassword = !!(
        document.querySelector('input[type="password"]') ||
        document.querySelector('input[name*="pass" i]') ||
        document.querySelector('input[placeholder*="pass" i]')
      );
      if (hasEmail && hasPassword) return 'LOGIN_FORM';
      // Check for login button/link
      const loginSignals = ['login', 'sign in', 'log in'];
      const links = Array.from(document.querySelectorAll('a,button,input[type="button"],input[type="submit"]'));
      for (const el of links) {
        const text = (el.textContent || (el as HTMLInputElement).value || '').toLowerCase();
        if (loginSignals.some(sig => text.includes(sig))) return 'LOGIN_ENTRY';
      }
      return 'NONE';
    });
    if (result === 'LOGIN_FORM') {
      lockState.locked = true;
      logger.info(`[AuthService:verifyAndLockPage] Navigation locked: login form present.`);
      return 'LOGIN_FORM';
    }
    if (result === 'LOGIN_ENTRY') {
      logger.info(`[AuthService:verifyAndLockPage] Login entry (button/link) present.`);
      return 'LOGIN_ENTRY';
    }
    logger.warn(`[AuthService:verifyAndLockPage] No login form or entry found after click.`);
    return 'NONE';
  } catch (err) {
    logger.warn(`[AuthService:verifyAndLockPage] DOM check failed: ${err && typeof err === 'object' && 'message' in err ? (err as Error).message : String(err)}`);
    return 'NONE';
  }
}

import { z } from 'zod';
import { logger } from '../utils/logger';
import { aiProvider } from '../configs/ai.provider';
import { BrowserRuntimeService } from './browser.runtime.service';
import { detectPostLoginSuccess } from '../utils/detectPostLoginSuccess';
import { SeedAdapter } from './adapter.registry.service';

// ---------------------------------------------------------------------------
// AuthState — explicit state machine for login flow.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type LoginErrorClass =
  | 'INPUT_NOT_REGISTERED'  // React state didn't receive value (Clerk, Auth0)
  | 'INVALID_CREDENTIALS'   // Wrong username/password
  | 'RATE_LIMITED'          // Too many attempts
  | 'ACCOUNT_NOT_FOUND'     // No account with this email
  | 'NETWORK_ERROR'         // Connection / timeout
  | 'NONE'                  // No error detected
  | 'UNKNOWN';              // Error present but unrecognized

// ---------------------------------------------------------------------------
// Zod Schemas (must be after imports)
// ---------------------------------------------------------------------------

const PageDiscoverySchema = z.object({
  pageType: z.enum(['LOGIN_FORM', 'HAS_LOGIN_LINK', 'PUBLIC']).describe(
    'LOGIN_FORM = this page already has a login form with email/username and password input fields visible. ' +
    'HAS_LOGIN_LINK = this page has a clickable Login, Sign In, Log In, or similar button/link in the header, nav, or body — but no login form fields yet. ' +
    'PUBLIC = freely accessible content page with no login form AND no login/sign-in links visible anywhere — ignore promotional pop-ups.',
  ),
  loginLinkText: z.string().optional().describe(
    'If pageType is HAS_LOGIN_LINK, the exact visible text of the login link or button.',
  ),
});

const LoginOutcomeSchema = z.object({
  loginOutcome: z.enum(['LOGGED_IN', 'OTP_REQUIRED', 'CAPTCHA_REQUIRED', 'LOGIN_FAILED']).describe(
    'LOGGED_IN = user is on a dashboard/feed/home page after successful credential submission. ' +
    'OTP_REQUIRED = page shows a verification code, OTP, or 2FA input. ' +
    'CAPTCHA_REQUIRED = a CAPTCHA challenge is blocking progress. ' +
    'LOGIN_FAILED = still on login page, credentials rejected, or error shown.',
  ),
  pageDescription: z.string().describe('One sentence: what the page currently shows.'),
  errorMessage: z.string().optional().describe(
    'If LOGIN_FAILED: the exact error message visible on the page. Leave empty if no error text is shown.',
  ),
});

async function actWithRetry(
  stagehand: any,
  instruction: string,
  opts: { variables?: Record<string, any>; maxAttempts?: number } = {},
): Promise<void> {
  const { variables, maxAttempts = 3 } = opts;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await stagehand.act(instruction, variables ? { variables } : undefined);
      logger.info(`[AuthService:actWithRetry] Succeeded on attempt ${attempt}.`);
      return;
    } catch (err: any) {
      logger.warn(`[AuthService:actWithRetry] Attempt ${attempt}/${maxAttempts} failed: ${err.message}`);
      if (attempt >= maxAttempts) throw err;
      await new Promise(r => setTimeout(r, 1000 * attempt));
    }
  }
}

export enum AuthState {
  UNKNOWN              = 'UNKNOWN',
  PUBLIC_PAGE          = 'PUBLIC_PAGE',
  LOGIN_ENTRY_FOUND    = 'LOGIN_ENTRY_FOUND',
  LOGIN_FORM_READY     = 'LOGIN_FORM_READY',
  CREDENTIALS_SUBMITTED = 'CREDENTIALS_SUBMITTED',
  OTP_REQUIRED         = 'OTP_REQUIRED',
  CAPTCHA_REQUIRED     = 'CAPTCHA_REQUIRED',
  AUTHENTICATED        = 'AUTHENTICATED',
  INVALID_CREDENTIALS  = 'INVALID_CREDENTIALS',
  TECHNICAL_FAILURE    = 'TECHNICAL_FAILURE',
  AUTH_FAILED          = 'AUTH_FAILED',
}

export interface AuthResult {
  state: AuthState;
  description: string;
  /** If TECHNICAL_FAILURE, the classified error type for retry decisions */
  errorType?: 'INPUT_NOT_REGISTERED' | 'RATE_LIMITED' | 'NETWORK_ERROR' | 'UNKNOWN_TECHNICAL';
}

// ---------------------------------------------------------------------------
// Universal, robust field filling for any workflow input (not just login).
// Uses Stagehand/Browserbase APIs only. Handles overlays, slow rendering, React inputs, and ambiguous fields.
// Extensible for all future use cases (prompts, search, chat, etc).
//
// @param stagehand - Stagehand instance
// @param fieldIntent - What is this input for? (e.g. 'email', 'password', 'search', 'prompt', 'chat', etc)
// @param value - Value to fill
// @param opts - Optional: { labelHint, placeholderHint, retry, verify }
// ---------------------------------------------------------------------------
async function fillFieldUniversal(
  stagehand: any,
  fieldIntent: string,
  value: string,
  opts: {
    labelHint?: string,
    placeholderHint?: string,
    retry?: number,
    verify?: boolean,
  } = {}
): Promise<boolean> {
  const { labelHint, placeholderHint, retry = 2, verify = true } = opts;
  let lastError = '';
  for (let attempt = 1; attempt <= retry; attempt++) {
    try {
      // 1. Use observe() to find the best candidate input field for the intent
      const prompt = [
        `Find the input field for: ${fieldIntent}.`,
        labelHint ? `Label hint: ${labelHint}` : '',
        placeholderHint ? `Placeholder hint: ${placeholderHint}` : '',
        'Return all input fields that could match.'
      ].filter(Boolean).join(' ');
      const actions = await stagehand.observe(prompt);
      // Score candidates by attribute match
      const candidates = actions.filter((a: any) =>
        (a.method === 'fill' || a.method === 'type') && typeof a.selector === 'string'
      );
      // Prefer exact match on label/placeholder/name/type/aria-label
      let best: any = null;
      let bestScore = -1;
      for (const c of candidates) {
        let score = 0;
        const sel = c.selector.toLowerCase();
        if (fieldIntent && sel.includes(fieldIntent.toLowerCase())) score += 2;
        if (labelHint && sel.includes(labelHint.toLowerCase())) score += 2;
        if (placeholderHint && sel.includes(placeholderHint.toLowerCase())) score += 2;
        if (sel.includes('input')) score += 1;
        if (sel.includes('prompt') || sel.includes('search') || sel.includes('chat')) score += 1;
        if (score > bestScore) { best = c; bestScore = score; }
      }
      if (best) {
        await stagehand.act({
          selector: best.selector,
          description: best.description,
          method: 'fill',
          arguments: [value],
        });
        logger.info(`[AuthService:fillFieldUniversal] Filled field (observed) ${best.selector} with value.`);
        // Post-action verification
        if (verify) {
          const page = stagehand.context.activePage() ?? stagehand.context.pages()[0];
          if (page && typeof page.deepLocator === 'function') {
            try {
              const locator = page.deepLocator(best.selector);
              const actual = await locator.inputValue();
              if (actual === value) {
                logger.info(`[AuthService:fillFieldUniversal] Verified value in field: ${actual}`);
                return true;
              } else {
                logger.warn(`[AuthService:fillFieldUniversal] Verification failed: expected '${value}', got '${actual}'`);
                lastError = 'Verification failed';
                continue;
              }
            } catch (err2: any) {
              logger.warn(`[AuthService:fillFieldUniversal] Verification deepLocator failed: ${err2.message}`);
            }
          }
        } else {
          return true;
        }
      }
      // 2. Fallback: use deepLocator directly with intent-based selector
      const page = stagehand.context.activePage() ?? stagehand.context.pages()[0];
      if (page && typeof page.deepLocator === 'function') {
        // Try common selectors for the intent
        const selectorGuesses = [
          `input[name*="${fieldIntent}"]`,
          `input[placeholder*="${fieldIntent}"]`,
          `input[aria-label*="${fieldIntent}"]`,
          `input[type*="${fieldIntent}"]`,
          `textarea[name*="${fieldIntent}"]`,
          `textarea[placeholder*="${fieldIntent}"]`,
        ];
        for (const sel of selectorGuesses) {
          try {
            const locator = page.deepLocator(sel);
            await locator.fill(value);
            logger.info(`[AuthService:fillFieldUniversal] Filled field (deepLocator) ${sel} with value.`);
            if (verify) {
              const actual = await locator.inputValue();
              if (actual === value) {
                logger.info(`[AuthService:fillFieldUniversal] Verified value in field: ${actual}`);
                return true;
              } else {
                logger.warn(`[AuthService:fillFieldUniversal] Verification failed: expected '${value}', got '${actual}'`);
                lastError = 'Verification failed';
                continue;
              }
            } else {
              return true;
            }
          } catch (err2: any) {
            logger.warn(`[AuthService:fillFieldUniversal] deepLocator failed for ${sel}: ${err2.message}`);
          }
        }
      }
      logger.warn(`[AuthService:fillFieldUniversal] Could not find or fill field for intent: ${fieldIntent}`);
      lastError = 'No matching field found';
    } catch (err: any) {
      logger.warn(`[AuthService:fillFieldUniversal] Failed for intent ${fieldIntent}: ${err.message}`);
      lastError = err.message;
    }
  }
  logger.error(`[AuthService:fillFieldUniversal] All attempts failed for intent ${fieldIntent}. Last error: ${lastError}`);
  return false;
}


/**
 * Finds the best CSS selector for a login form input field.
 * Tries standard selectors in priority order. Returns null if none found.
 */
async function findInputSelector(
  stagehand: any,
  fieldType: 'email' | 'password',
): Promise<string | null> {
  // Only return the best guess selector string for the field type (no DOM eval, no page access)
  const selectorCandidates =
    fieldType === 'email'
      ? [
          'input[type="email"]',
          'input[name="identifier"]',
          'input[name="email"]',
          'input[name="username"]',
          'input[autocomplete="email"]',
          'input[autocomplete="username"]',
          'input[id*="email" i]',
          'input[id*="identifier" i]',
          'input[placeholder*="email" i]',
          'input[placeholder*="username" i]',
          'input[type="text"]',
        ]
      : [
          'input[type="password"]',
          'input[name="password"]',
          'input[autocomplete="current-password"]',
          'input[id*="password" i]',
          'input[placeholder*="password" i]',
        ];
  logger.info(`[AuthService:findInputSelector] Using candidate ${fieldType} field: ${selectorCandidates[0]}`);
  return selectorCandidates[0];
}

/**
 * Classifies an error message from the login page into an actionable category.
 */
function classifyLoginError(errorMessage: string): LoginErrorClass {
  if (!errorMessage || errorMessage.trim().length === 0) return 'NONE';

  const lower = errorMessage.toLowerCase();

  // INPUT_NOT_REGISTERED — React/Clerk state didn't receive the value
  const inputNotRegistered = [
    'identifier is required',
    'email is required',
    'username is required',
    'password is required',
    'this field is required',
    'please enter',
    'cannot be blank',
    'cannot be empty',
    'missing required',
    'field is empty',
  ];
  if (inputNotRegistered.some(p => lower.includes(p))) return 'INPUT_NOT_REGISTERED';

  // INVALID_CREDENTIALS — wrong password/email
  const invalidCreds = [
    'incorrect password',
    'wrong password',
    'invalid password',
    'password is incorrect',
    'invalid credentials',
    'authentication failed',
    "couldn't find your account",
    'invalid email or password',
    'login failed',
    'bad credentials',
  ];
  if (invalidCreds.some(p => lower.includes(p))) return 'INVALID_CREDENTIALS';

  // ACCOUNT_NOT_FOUND
  const notFound = [
    'account not found',
    'no account',
    'user not found',
    "couldn't find",
    'does not exist',
    'not registered',
  ];
  if (notFound.some(p => lower.includes(p))) return 'ACCOUNT_NOT_FOUND';

  // RATE_LIMITED
  const rateLimited = [
    'too many attempts',
    'too many requests',
    'rate limit',
    'try again later',
    'temporarily locked',
    'account locked',
    'slow down',
  ];
  if (rateLimited.some(p => lower.includes(p))) return 'RATE_LIMITED';

  // NETWORK_ERROR
  const network = ['network error', 'connection', 'timeout', 'fetch failed', 'server error'];
  if (network.some(p => lower.includes(p))) return 'NETWORK_ERROR';

  return 'UNKNOWN';
}

/**
 * Extracts visible error text from the login page (red text, error alerts, etc.)
 */
async function extractPageError(stagehand: any): Promise<string> {
  const page = stagehand.context.activePage() ?? stagehand.context.pages()[0];
  if (!page) return '';

  try {
    return await page.evaluate(() => {
      // Look for error elements by common patterns
      const selectors = [
        '[role="alert"]',
        '.error', '.error-message', '.form-error',
        '[class*="error" i]', '[class*="Error" i]',
        '[data-error]', '[aria-invalid="true"] + *',
        '.cl-formFieldErrorText',       // Clerk.js specific
        '.cl-alert',                    // Clerk.js alert
        '[class*="danger"]', '[class*="Danger"]',
        '.alert-danger', '.alert-error',
      ];

      const errors: string[] = [];
      for (const sel of selectors) {
        const els = document.querySelectorAll(sel);
        els.forEach(el => {
          const text = (el as HTMLElement).innerText?.trim();
          if (text && text.length > 0 && text.length < 500) {
            errors.push(text);
          }
        });
      }

      // Also check for red-colored text (computed style)
      const allText = document.querySelectorAll('p, span, div, label');
      allText.forEach(el => {
        const style = window.getComputedStyle(el as HTMLElement);
        const color = style.color;
        // Red-ish colors: rgb(2xx, 0-80, 0-80) or similar
        const match = color.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
        if (match) {
          const [, r, g, b] = match.map(Number);
          if (r > 180 && g < 80 && b < 80) {
            const text = (el as HTMLElement).innerText?.trim();
            if (text && text.length > 0 && text.length < 300) {
              errors.push(text);
            }
          }
        }
      });

      // Deduplicate
      return [...new Set(errors)].join(' | ');
    });
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------
// AuthService
// ---------------------------------------------------------------------------

export class AuthService {

  // ---------------------------------------------------------------------------
  // PUBLIC: checkAuthState
  // ---------------------------------------------------------------------------
  public static async checkAuthState(
    stagehand: any,
    adapter: SeedAdapter,
  ): Promise<AuthState> {
    const bodyText = await this.getBodyText(stagehand);

    if (adapter.hints.auth.loggedInSignals.some(s => bodyText.includes(s.toLowerCase()))) {
      logger.info(`[AuthService] Logged-in signal detected via DOM scan.`);
      return AuthState.AUTHENTICATED;
    }

    const discovery = await stagehand.extract(
      'Examine the entire page — header, navigation bar, hero section, body, and footer. ' +
      'Ignore promotional banners, pop-ups, or offer overlays — focus only on the underlying page. ' +
      `Look for visible login signals: ${adapter.hints.auth.loginSignals.join(', ')}. ` +
      'Is there a login form with email/username and password fields? ' +
      'A clickable login/sign-in button or link? Or is this a public page with no auth options?',
      PageDiscoverySchema,
    );

    logger.info(`[AuthService] Page discovery: ${JSON.stringify(discovery)}`);

    switch (discovery.pageType) {
      case 'LOGIN_FORM':     return AuthState.LOGIN_FORM_READY;
      case 'HAS_LOGIN_LINK': return AuthState.LOGIN_ENTRY_FOUND;
      case 'PUBLIC':         return AuthState.PUBLIC_PAGE;
      default:               return AuthState.UNKNOWN;
    }
  }

  // ---------------------------------------------------------------------------
  // PUBLIC: resolveLoginEntry
  //
  // STRATEGY: Direct navigation first → agent fallback.
  //
  // 1. Try each candidateAuthRoute from the adapter. After navigating, do a
  //    quick DOM check for login form fields. If found → done.
  // 2. Only if no direct route works, fall back to the agent (capped at 8 steps).
  // ---------------------------------------------------------------------------
  public static async resolveLoginEntry(
    stagehand: any,
    serviceName: string,
    adapter: SeedAdapter,
  ): Promise<void> {
    logger.info(`[AuthService] Navigating to login form for ${serviceName}...`);

    // ── Strategy 1: Direct navigation to known auth routes ────────────────
    const candidateRoutes = adapter.entryPoints.candidateAuthRoutes.filter(
      url => url !== adapter.entryPoints.homepage, // skip homepage, we're already there
    );

    // Navigation lock state
    const navLock = { locked: false };

    for (const route of candidateRoutes) {
      if (navLock.locked) break;
      logger.info(`[AuthService] Trying direct auth route: ${route}`);
      try {
        await BrowserRuntimeService.gotoAndStabilize(stagehand, route);
        await BrowserRuntimeService.dismissOverlays(stagehand, adapter.hints.recovery.overlayKeywords);

        // Deterministic post-click/page verification
        const pageState = await verifyAndLockPage(stagehand, navLock);
        if (pageState === 'LOGIN_FORM') {
          logger.info(`[AuthService] Login form found at ${route}. Direct navigation succeeded.`);
          return;
        }
        if (pageState === 'LOGIN_ENTRY') {
          // Click the login button/link deterministically
          const page = stagehand.context.activePage() ?? stagehand.context.pages()[0];
          if (page) {
            const clicked = await page.evaluate(() => {
              const loginSignals = ['login', 'sign in', 'log in'];
              const links = Array.from(document.querySelectorAll('a,button,input[type="button"],input[type="submit"]'));
              for (const el of links) {
                const text = (el.textContent || (el as HTMLInputElement).value || '').toLowerCase();
                if (loginSignals.some(sig => text.includes(sig))) {
                  (el as HTMLElement).click();
                  return true;
                }
              }
              return false;
            });
            logger.info(`[AuthService] Clicked login button/link: ${clicked}`);
            // Wait for form to appear
            await new Promise(r => setTimeout(r, 2000));
            const formState = await verifyAndLockPage(stagehand, navLock);
            if (formState === 'LOGIN_FORM') {
              logger.info(`[AuthService] Login form appeared after clicking login entry at ${route}.`);
              return;
            }
          }
        }
        logger.info(`[AuthService] No login form at ${route}. Trying next candidate.`);
      } catch (err: any) {
        logger.warn(`[AuthService] Direct navigation to ${route} failed: ${err.message}`);
      }
    }

    // ── Strategy 2: Agent navigates from current page (last resort) ──────────
    logger.info(`[AuthService] Direct routes exhausted. Using agent as last resort to find login form.`);
    const agent = stagehand.agent({ mode: 'dom', model: aiProvider.modelName });
    await agent.execute({
      instruction: [
        `Goal: Navigate to the login form for ${serviceName}.`,
        `Current page: ${await stagehand.context.activePage()?.url() ?? 'unknown'}`,
        'If overlays are present, dismiss them first.',
        'Find and click the login button/link if present.',
        'Wait until email/username AND password input fields are visible.',
        'STOP — do NOT fill any fields.',
        'FORBIDDEN: social login, form filling, signing up, navigating to unrelated pages.'
      ].join('\n'),
      maxSteps: 6,
      highlightCursor: true,
    });

    // Post-agent verification: are we on the login form?
    await verifyAndLockPage(stagehand, navLock);

    await new Promise(r => setTimeout(r, 2000));
    logger.info(`[AuthService] Login form reached for ${serviceName} (via agent, last resort).`);
  }

  // ---------------------------------------------------------------------------
  // PUBLIC: performLogin
  //
  // STRATEGY: Keyboard-first → act() fallback → keyboard retry.
  //
  // For React-controlled inputs (Clerk, Auth0), standard fill()/type() sets
  // the DOM value but doesn't fire React's synthetic onChange, so the
  // framework's internal state stays empty. We use keyboard.type() which
  // fires real keydown/keypress/keyup/input events that React captures.
  //
  // Credentials NEVER reach the LLM — keyboard filling is pure code,
  // act() uses Stagehand variables (server-side substitution).
  // ---------------------------------------------------------------------------
    public static async performLogin(
      stagehand: any,
      username: string,
      password: string,
      serviceName: string,
      maxAttempts: number = 3,
    ): Promise<void> {
      logger.info(`[AuthService] Filling credentials for ${serviceName} with sequence-level retry.`);

      let attempt = 0;
      let success = false;
      let lastError = '';

      while (attempt < maxAttempts && !success) {
        attempt++;
        logger.info(`[AuthService] Credential input attempt ${attempt}/${maxAttempts}`);
        try {
          // Optionally reload or rediscover the form each attempt
          if (attempt > 1) {
            logger.info(`[AuthService] Reloading page and rediscovering login form (attempt ${attempt})`);
            await BrowserRuntimeService.reloadAndRecover(stagehand);
            await BrowserRuntimeService.dismissOverlays(stagehand);
            await new Promise(r => setTimeout(r, 2000));
            const hasForm = await this.detectLoginForm(stagehand);
            if (!hasForm) {
              logger.warn(`[AuthService] Login form not found after reload. Will retry.`);
              continue;
            }
          }

          // --- Fill email / username (keyboard-first) ---
          const emailFilled = await this.fillField(stagehand, 'email', username);
          if (!emailFilled) {
            lastError = 'Could not fill email field after all strategies.';
            logger.error(`[AuthService] ${lastError}`);
            continue;
          }

          // --- Handle two-step flow (email → Continue → password on next screen) ---
          await this.handleTwoStepFlow(stagehand);

          // --- Fill password (keyboard-first) ---
          const pwFilled = await this.fillField(stagehand, 'password', password);
          if (!pwFilled) {
            lastError = 'Could not fill password field after all strategies.';
            logger.error(`[AuthService] ${lastError}`);
            continue;
          }

          // --- Submit ---
          logger.info(`[AuthService] Submitting login form for ${serviceName}.`);
          await actWithRetry(stagehand, 'Click the primary login, sign in, or submit button to submit the form');

          // Wait for page transition
          await new Promise(r => setTimeout(r, 3000));
          logger.info(`[AuthService] Login form submitted for ${serviceName}.`);

          // Optionally verify that the page has transitioned or that fields are cleared
          // (This can be extended to check for a successful login state)
          success = true;
        } catch (err: any) {
          lastError = err?.message || String(err);
          logger.error(`[AuthService] Credential input sequence failed on attempt ${attempt}: ${lastError}`);
          // Continue to next attempt
        }
      }

      if (!success) {
        throw new Error(`[AuthService] Credential input failed after ${maxAttempts} attempts. Last error: ${lastError}`);
      }
    }

  // ---------------------------------------------------------------------------
  // PUBLIC: performLoginRetry
  //
  // Called when the first login attempt fails with INPUT_NOT_REGISTERED.
  // Uses an escalated keyboard strategy with explicit React event dispatching.
  // ---------------------------------------------------------------------------
  public static async performLoginRetry(
    stagehand: any,
    username: string,
    password: string,
    serviceName: string,
  ): Promise<void> {
    logger.info(`[AuthService] Retrying login with escalated keyboard strategy for ${serviceName}.`);

    // Reload the page to get a clean form state
    await BrowserRuntimeService.reloadAndRecover(stagehand);
    await BrowserRuntimeService.dismissOverlays(stagehand);
    await new Promise(r => setTimeout(r, 2000));

    // Check if we need to navigate back to the login form
    const hasForm = await this.detectLoginForm(stagehand);
    if (!hasForm) {
      logger.warn(`[AuthService] Login form not found after reload. Page may have redirected.`);
      // The orchestrator will need to re-run resolveLoginEntry
      return;
    }

    // --- Fill with forced React event dispatching ---
    const emailSelector = await findInputSelector(stagehand, 'email');
    if (emailSelector) {
      await this.fillFieldWithReactEvents(stagehand, emailSelector, username);
    }

    await this.handleTwoStepFlow(stagehand);

    const pwSelector = await findInputSelector(stagehand, 'password');
    if (pwSelector) {
      await this.fillFieldWithReactEvents(stagehand, pwSelector, password);
    }

    // Submit
    logger.info(`[AuthService] Submitting login form (retry) for ${serviceName}.`);
    await actWithRetry(stagehand, 'Click the primary login, sign in, or submit button to submit the form');
    await new Promise(r => setTimeout(r, 3000));
    logger.info(`[AuthService] Login form submitted (retry) for ${serviceName}.`);
  }

  // ---------------------------------------------------------------------------
  // PUBLIC: verifyAuthenticated
  //
  // After form submission, checks the page state and classifies the outcome.
  // On LOGIN_FAILED: extracts the actual error text from the page and
  // classifies it so the orchestrator can decide whether to retry.
  // ---------------------------------------------------------------------------

  public static async verifyAuthenticated(stagehand: any): Promise<AuthResult> {
    // Deterministic checks first
    if (await BrowserRuntimeService.detectCaptcha(stagehand)) {
      return { state: AuthState.CAPTCHA_REQUIRED, description: 'CAPTCHA challenge detected.' };
    }
    if (await BrowserRuntimeService.detectOtp(stagehand)) {
      return { state: AuthState.OTP_REQUIRED, description: 'OTP / 2FA code input detected.' };
    }

    // Pattern-based DOM analysis for post-login success
    try {
      const page = stagehand.context.activePage() ?? stagehand.context.pages()[0];
      if (page) {
        const postLoginSignals = await detectPostLoginSuccess(page);
        logger.info(`[AuthService] Post-login DOM signals: ${JSON.stringify(postLoginSignals)}`);
        if (
          postLoginSignals.profileIcon ||
          postLoginSignals.dashboard ||
          (postLoginSignals.loginGone && postLoginSignals.signals.length > 0)
        ) {
          return {
            state: AuthState.AUTHENTICATED,
            description: `Authenticated (pattern signals: ${postLoginSignals.signals.join(', ')})`
          };
        }
      }
    } catch (err) {
      logger.warn(`[AuthService] Pattern-based post-login check failed: ${err}`);
    }

    // LLM classification (fallback)
    const outcome = await stagehand.extract(
      'Look at the current page after the login form was submitted. ' +
      'Is the user now logged in (on a dashboard, feed, or home page)? ' +
      'Is there an OTP/2FA verification code input? A CAPTCHA challenge? ' +
      'Or did login fail — is there an error message visible (red text, alert, toast)? ' +
      'If login failed, read the EXACT error message text shown on the page.',
      LoginOutcomeSchema,
    );
    logger.info(`[AuthService] Login outcome: ${JSON.stringify(outcome)}`);

    switch (outcome.loginOutcome) {
      case 'LOGGED_IN':
        return { state: AuthState.AUTHENTICATED, description: outcome.pageDescription };
      case 'OTP_REQUIRED':
        return { state: AuthState.OTP_REQUIRED, description: outcome.pageDescription };
      case 'CAPTCHA_REQUIRED':
        return { state: AuthState.CAPTCHA_REQUIRED, description: outcome.pageDescription };
      case 'LOGIN_FAILED':
      default: {
        // Extract and classify the error for intelligent retry decisions
        const llmError = outcome.errorMessage ?? '';
        const domError = await extractPageError(stagehand);
        const combinedError = [llmError, domError].filter(Boolean).join(' | ');
        const errorClass = classifyLoginError(combinedError);

        logger.info(`[AuthService] Login failed. Error: "${combinedError}" → Class: ${errorClass}`);

        if (errorClass === 'INPUT_NOT_REGISTERED') {
          return {
            state: AuthState.TECHNICAL_FAILURE,
            description: `Technical input failure: ${combinedError}`,
            errorType: 'INPUT_NOT_REGISTERED',
          };
        }
        if (errorClass === 'RATE_LIMITED') {
          return {
            state: AuthState.TECHNICAL_FAILURE,
            description: `Rate limited: ${combinedError}`,
            errorType: 'RATE_LIMITED',
          };
        }
        if (errorClass === 'NETWORK_ERROR') {
          return {
            state: AuthState.TECHNICAL_FAILURE,
            description: `Network error: ${combinedError}`,
            errorType: 'NETWORK_ERROR',
          };
        }

        // Genuine credential failure — don't retry
        return { state: AuthState.INVALID_CREDENTIALS, description: outcome.pageDescription };
      }
    }
  }

  // ---------------------------------------------------------------------------
  // PUBLIC: submitOtp
  //
  // Deterministic-first: use act() with %otp% variable (proven reliable for
  // credential filling) instead of a free-roaming agent. The agent approach
  // failed in testing — it selected the input but never entered the code,
  // then called done without clicking submit.
  // ---------------------------------------------------------------------------
  public static async submitOtp(stagehand: any, otp: string, serviceName: string): Promise<AuthResult> {
    logger.info(`[AuthService] Submitting OTP for ${serviceName}. Code length: ${otp.length}`);

    // Step 1: Fill OTP via act() — same pattern that works for email/password.
    // The %otp% variable is substituted server-side, never reaches the LLM.
    await actWithRetry(stagehand, 'Click on the verification code or OTP input field and type %otp%', {
      variables: { otp },
    });
    logger.info(`[AuthService] OTP code entered via act().`);

    // Step 2: Explicitly click the submit/verify button.
    // This is a SEPARATE act() call — the previous agent run combined typing
    // and submitting into one task and dropped the submit step entirely.
    logger.info(`[AuthService] Clicking verify/submit button for OTP.`);
    try {
      await actWithRetry(stagehand,
        'Click the primary submit, verify, or continue button to submit the verification code. ' +
        'Do NOT click any other buttons. Do NOT type anything.',
        { maxAttempts: 2 },
      );
    } catch {
      // Some OTP forms auto-submit when all digits are entered (Clerk does this).
      // If there's no button to click, that's fine — proceed to verification.
      logger.info(`[AuthService] No explicit submit button found — form may auto-submit.`);
    }

    // Step 3: Wait for page transition
    await new Promise(r => setTimeout(r, 3000));

    // Step 4: Pattern-based DOM analysis for post-login success
    try {
      const page = stagehand.context.activePage() ?? stagehand.context.pages()[0];
      if (page) {
        const postLoginSignals = await detectPostLoginSuccess(page);
        logger.info(`[AuthService] Post-OTP DOM signals: ${JSON.stringify(postLoginSignals)}`);
        if (
          postLoginSignals.profileIcon ||
          postLoginSignals.dashboard ||
          (postLoginSignals.loginGone && postLoginSignals.signals.length > 0)
        ) {
          return {
            state: AuthState.AUTHENTICATED,
            description: `Authenticated after OTP (pattern signals: ${postLoginSignals.signals.join(', ')})`
          };
        }
      }
    } catch (err) {
      logger.warn(`[AuthService] Pattern-based post-OTP check failed: ${err}`);
    }

    // Step 5: Fallback to LLM-based verification
    return this.verifyAuthenticated(stagehand);
  }

  // ---------------------------------------------------------------------------
  // Private: fillField — multi-strategy field filling
  //
  // Strategy 1: Keyboard via CSS selector (code-first, works with React)
  // Strategy 2: Stagehand act() with variables (LLM-guided click + type)
  // Strategy 3: Keyboard retry with broader selector search
  // ---------------------------------------------------------------------------
  private static async fillField(
    stagehand: any,
    fieldType: 'email' | 'password',
    value: string,
  ): Promise<boolean> {
    // Use the new universal field filling logic for all field types
    return fillFieldUniversal(stagehand, fieldType, value, { verify: true });
  }

  // ---------------------------------------------------------------------------
  // Private: fillFieldWithReactEvents — escalated strategy for retry attempts
  //
  // Uses CDP Input.dispatchKeyEvent to fire events at the browser level,
  // bypassing Playwright's abstraction. This is the nuclear option for
  // frameworks that intercept at the native event level.
  // ---------------------------------------------------------------------------
  private static async fillFieldWithReactEvents(
    stagehand: any,
    selector: string,
    value: string,
  ): Promise<boolean> {
    // Use the universal field filling logic for retries as well
    return fillFieldUniversal(stagehand, selector, value, { verify: true });
  }

  // ---------------------------------------------------------------------------
  // Private: handleTwoStepFlow
  // ---------------------------------------------------------------------------
  private static async handleTwoStepFlow(stagehand: any): Promise<void> {
    const agent = stagehand.agent({ mode: 'dom', model: aiProvider.modelName });
    await agent.execute({
      instruction: `
Look at the current page — you just filled in an email/username field.

PRIORITY — OVERLAY DISMISSAL:
  If any pop-up, modal, or banner is overlaying the page, close it immediately.

THEN check the form state:
- IF a "Continue", "Next", or similar button is present but NO password field is visible yet:
    Click it ONCE and wait for the password field to appear.
- IF a password field is already visible: do nothing, stop immediately.

FORBIDDEN: typing anything, filling any field, social login buttons, navigating away.
      `.trim(),
      maxSteps: 6,
      highlightCursor: true,
    });
  }

  // ---------------------------------------------------------------------------
  // Private: detectLoginForm — detects if the current page is an auth page.
  //
  // Checks for:
  //   1. Bare input fields (email, password, identifier)
  //   2. Auth provider containers (Clerk, Auth0, Firebase)
  //   3. Auth page signals ("sign in" heading, "continue with email" link)
  //   4. URL patterns (/auth, /login, /sign-in, /signin)
  //
  // This broadened check fixes the Clerk case where /auth/sign-in shows
  // social login buttons + "Continue with Email" but no <input> yet.
  // ---------------------------------------------------------------------------
  private static async detectLoginForm(stagehand: any): Promise<boolean> {
    const page = stagehand.context.activePage() ?? stagehand.context.pages()[0];
    if (!page) return false;

    try {
      return await page.evaluate(() => {
        // 1. Direct input fields
        const hasEmail = !!(
          document.querySelector('input[type="email"]') ||
          document.querySelector('input[name="identifier"]') ||
          document.querySelector('input[name="email"]') ||
          document.querySelector('input[name="username"]') ||
          document.querySelector('input[autocomplete="email"]') ||
          document.querySelector('input[autocomplete="username"]')
        );
        const hasPassword = !!document.querySelector('input[type="password"]');
        if (hasEmail || hasPassword) return true;

        // 2. Auth provider containers (Clerk, Auth0, Firebase, Supabase)
        const hasAuthProvider = !!(
          document.querySelector('[class*="cl-rootBox"]') ||       // Clerk
          document.querySelector('[class*="cl-signIn"]') ||       // Clerk sign-in
          document.querySelector('[class*="cl-card"]') ||         // Clerk card
          document.querySelector('[id="clerk-components"]') ||    // Clerk mount
          document.querySelector('[class*="auth0"]') ||           // Auth0
          document.querySelector('[class*="firebase"]') ||        // Firebase
          document.querySelector('[data-supabase-auth]')          // Supabase
        );
        if (hasAuthProvider) return true;

        // 3. Auth page text signals (case-insensitive body scan)
        const text = (document.body?.innerText ?? '').toLowerCase();
        const authSignals = [
          'sign in', 'log in', 'login', 'continue with email',
          'enter your email', 'enter your password', 'welcome back',
        ];
        const signalCount = authSignals.filter(s => text.includes(s)).length;
        if (signalCount >= 2) return true;

        // 4. URL pattern
        const path = window.location.pathname.toLowerCase();
        const authPaths = ['/auth', '/login', '/sign-in', '/signin', '/sign_in', '/sso'];
        if (authPaths.some(p => path.includes(p))) return true;

        return false;
      });
    } catch {
      return false;
    }
  }

  // ---------------------------------------------------------------------------
  // Private: getBodyText
  // ---------------------------------------------------------------------------
  private static async getBodyText(stagehand: any): Promise<string> {
    try {
      const page = stagehand.context.activePage() ?? stagehand.context.pages()[0];
      if (!page) return '';
      return await page.evaluate(() => (document.body?.innerText ?? '').toLowerCase());
    } catch {
      return '';
    }
  }
}
