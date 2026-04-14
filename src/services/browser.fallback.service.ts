import { logger } from '../utils/logger';
import { VaultService } from './vault.service';
import { S3Service } from './s3.service';
import { z } from 'zod';
import { StructuredLLMService } from './llm.service';
import { BROWSER_PLANNER_SYSTEM_PROMPT, BROWSER_AUDITOR_SYSTEM_PROMPT } from '../prompts/browser.planner.prompt';
import * as BrowserbaseFactory from './browserbase.factory';
import { aiProvider } from '../configs/ai.provider';
import { BrowserRuntimeService } from './browser.runtime.service';
import { AdapterRegistryService } from './adapter.registry.service';

// NOTE: Prisma initialized inside methods to avoid module-level initialization issues

/**
 * Redacts known credential values from log strings to prevent accidental leakage.
 */
function redactSecrets(text: string, variables: Record<string, any>): string {
  let redacted = text;
  for (const val of Object.values(variables)) {
    if (typeof val === 'string' && val.length > 0) {
      // Use split+join for safe replacement (no regex special char issues)
      redacted = redacted.split(val).join('[REDACTED]');
    }
  }
  return redacted;
}

// --- ATOMIC ACTION SCHEMAS ---
const AtomicStepSchema = z.object({
  action: z.enum([
    'GOTO',           // Navigate to a URL
    'ACT',            // Natural language browser action
    'EXTRACT',        // Structured data extraction
    'SCROLL',         // Scroll the page
    'WAIT',           // Sleep or wait for an element/selector to appear
    'UPLOAD_FILE',    // Upload a file to an <input type="file"> element
    'SCREENSHOT',     // Capture current page screenshot to S3
    'GET_PAGE_URL',   // Return the current page URL (useful after redirects/OAuth)
  ]),
  instruction: z.string().describe("Clear, concise instruction for this specific step."),
  url: z.string().nullable().describe("Target URL for GOTO actions."),
  schema: z.string().nullable().describe("Custom data extraction goal or schema description for EXTRACT actions."),
  selector: z.string().nullable().optional().describe("CSS/XPath selector for UPLOAD_FILE (file input) or WAIT_FOR_ELEMENT."),
  filePath: z.string().nullable().optional().describe("S3 URL or absolute server file path for UPLOAD_FILE actions."),
  timeoutMs: z.number().optional().describe("Max wait time in ms for WAIT (element polling) and UPLOAD_FILE. Default: 60000."),
});

const PlanSchema = z.object({
  steps: z.array(AtomicStepSchema),
});

type AtomicStep = z.infer<typeof AtomicStepSchema>;

export class BrowserFallbackService {
  private static async decomposeInstruction(goal: string): Promise<AtomicStep[]> {
    logger.info(`Decomposing Goal: ${goal}`);

    const result = await StructuredLLMService.call(
      [
        ["system", BROWSER_PLANNER_SYSTEM_PROMPT],
        ["user", goal]
      ],
      PlanSchema,
      { modelName: aiProvider.modelName, temperature: 0.1 }
    );

    return result.steps;
  }


  /**
   * Autonomous Browser Kernel: 
   * Uses real Browserbase SDK + Stagehand for visual, navigation, or complex action tasks.
   */
  public static async executeVisuallyNavigableTask(
    tenantId: string,
    instruction: string,
    boundCredentialKey?: string
  ) {
    logger.info(`Autonomous Kernel dispatching Browserbase for Tenant ${tenantId}.`);

    const prisma = VaultService.getPrisma();

    let session: { id: string } | undefined;
    try {
      // 1. Create session + initialize Stagehand via factory.
      //    keepAlive: false — fallback tasks run to completion; no re-attachment needed.
      //    The session is explicitly terminated in both success and error paths below.
      const result = await BrowserbaseFactory.createSession({
        tenantId,
        keepAlive: false,
        userMetadata: { purpose: 'browser_fallback' },
      });
      session = result.session;

      logger.info(`Session Created: ${session.id}`);

      const stagehand = await BrowserbaseFactory.createStagehand({ sessionId: session.id });

      // 4. Resolve Context Variables (for Secure Auth)
      let stepVariables: Record<string, any> = {};
      if (boundCredentialKey) {
        const decryptedValue = await VaultService.getDecryptedCredential({ tenantId }, boundCredentialKey);
        if (decryptedValue) {
          try {
              const creds = JSON.parse(decryptedValue);
              // Use Stagehand %variable% pattern to avoid sending secrets to the LLM
              stepVariables = {
                username: creds.username || creds.email || creds.user || creds.login,
                password: creds.password || creds.pass || creds.secret
              };
              logger.info(`[Service] Bound secure variables for ${boundCredentialKey}. Proceeding with masked instructions.`);
          } catch (e) {
              // Fallback for non-JSON plaintext credentials
              stepVariables = { credentials: decryptedValue };
              logger.info(`[Service] Bound raw secure variable for ${boundCredentialKey}.`);
          }
        }
      }

      // 5. Execute Plan
      const steps = await this.decomposeInstruction(instruction);
      logger.info(`[Browser Kernel] Plan generated: ${steps.length} steps.`);
      steps.forEach((s, i) => logger.info(`  Step ${i + 1}: [${s.action}] ${s.instruction}`));

      let finalResult: any = {};

      for (const step of steps) {
        logger.info(`[Kernel Step] ${step.action}: ${step.instruction}`);

        let stepResult: any = null;
        let retryCount = 0;
        const MAX_STEP_RETRIES = 2;

        while (retryCount < MAX_STEP_RETRIES) {
          try {
            switch (step.action) {
              case 'GOTO':
                if (!step.url) throw new Error("GOTO missing URL");
                {
                  // Deterministic navigation: goto → networkidle → DOM quiet
                  await BrowserRuntimeService.gotoAndStabilize(stagehand, step.url);
                  logger.info(`[Kernel GOTO] Page stable at ${step.url}.`);

                  // Dismiss any overlay that appeared on load.
                  // seedAdapter keywords are resolved from the URL hostname for best-effort matching.
                  const hostname = (() => { try { return new URL(step.url).hostname.replace(/^www\./, ''); } catch { return ''; } })();
                  const adapter = await AdapterRegistryService.resolve(hostname);
                  await BrowserRuntimeService.dismissOverlays(stagehand, adapter.hints.recovery.overlayKeywords);

                  // Hydration scroll — triggers lazy-loaded content in JS-heavy SPAs
                  const page = stagehand.context.activePage() ?? stagehand.context.pages()[0];
                  if (page) await page.evaluate(() => window.scrollBy(0, 300));
                }
                break;

              case 'ACT': {
                // If instruction contains %variable% tokens and we have stepVariables,
                // use act() which supports secure variable masking (credentials never
                // reach the LLM). Otherwise use the hybrid agent for complex navigation.
                const hasVariableTokens = /%\w+%/.test(step.instruction) && Object.keys(stepVariables).length > 0;

                if (hasVariableTokens) {
                  logger.info(`[ACT] Executing via act() with secure variables: ${redactSecrets(step.instruction, stepVariables)}`);
                  // Retry act() up to 3 times — form fields can fail due to overlays,
                  // lazy-loaded elements, or focus race conditions.
                  let actError: any;
                  for (let actAttempt = 1; actAttempt <= 3; actAttempt++) {
                    try {
                      stepResult = await stagehand.act(step.instruction, {
                        variables: stepVariables,
                      });
                      actError = null;
                      break;
                    } catch (err: any) {
                      actError = err;
                      logger.warn(`[ACT] act() attempt ${actAttempt}/3 failed: ${err.message}`);
                      if (actAttempt < 3) await new Promise(r => setTimeout(r, 1000 * actAttempt));
                    }
                  }
                  if (actError) throw actError;
                } else {
                  logger.info(`[ACT] Executing via hybrid agent: ${step.instruction}`);
                  const agent = stagehand.agent({
                      mode: "hybrid",
                      model: aiProvider.modelName,
                      systemPrompt: BROWSER_AUDITOR_SYSTEM_PROMPT,
                  });

                  const agentResult = await agent.execute({
                      instruction: step.instruction,
                      maxSteps: 15,
                      highlightCursor: true,
                  });

                  stepResult = {
                      success: agentResult.success,
                      message: agentResult.message,
                      actions: agentResult.actions,
                  };
                }
                break;
              }

              case 'EXTRACT':
                try {
                  const extractionSchema = step.schema ? z.object({ data: z.any().describe(step.schema) }) : z.object({
                    analysis: z.string(),
                    data_points: z.array(z.string()).optional()
                  });

                  stepResult = await stagehand.extract(step.instruction, extractionSchema);

                  // Visual Rescue Logic: If extraction message suggests an empty DOM/loading, try to rescue
                  const analysisStr = JSON.stringify(stepResult).toLowerCase();
                  if (analysisStr.includes("no content") || analysisStr.includes("empty dom") || analysisStr.includes("loading")) {
                    logger.warn(`[Visual Rescue] Empty/Loading DOM detected during EXTRACT. Attempting rescue scroll & retry...`);
                    const rescuePage = stagehand.context.activePage() ?? stagehand.context.pages()[0];
                    if (rescuePage) await rescuePage.evaluate(() => window.scrollBy(0, 400));
                    await new Promise(r => setTimeout(r, 2500));
                    stepResult = await stagehand.extract(step.instruction, extractionSchema);
                  }

                  // Guard: Ensure extraction result is not empty
                  if (!stepResult || typeof stepResult !== 'object' || Object.keys(stepResult).length === 0) {
                    logger.warn(`[EXTRACT Guard] Empty extraction result: ${JSON.stringify(stepResult)}. Instruction: ${step.instruction}`);
                  }
                } catch (extractError: any) {
                  logger.error(`[EXTRACT Error] Failed to extract: ${extractError.message}`);
                  throw extractError;
                }
                break;

              case 'SCROLL': {
                const scrollPage = stagehand.context.activePage() ?? stagehand.context.pages()[0];
                if (!scrollPage) throw new Error('No active page for SCROLL.');
                await scrollPage.evaluate(() => window.scrollBy(0, 600));
                break;
              }

              case 'WAIT': {
                // If a selector is provided, poll until the element appears (async-generation wait).
                // Otherwise fall back to a simple sleep.
                const waitTimeoutMs = step.timeoutMs ?? 60000;
                if (step.selector) {
                  logger.info(`[Kernel WAIT] Polling for selector "${step.selector}" (timeout ${waitTimeoutMs}ms)`);
                  const waitPage = stagehand.context.activePage() ?? stagehand.context.pages()[0];
                  if (!waitPage) throw new Error('No active page for WAIT.');
                  const pollLocator = waitPage.locator(step.selector!);
                  const deadline = Date.now() + waitTimeoutMs;
                  while (Date.now() < deadline) {
                    if (await pollLocator.isVisible()) break;
                    await new Promise(r => setTimeout(r, 500));
                  }
                  if (!(await pollLocator.isVisible())) {
                    throw new Error(`[Kernel WAIT] Selector "${step.selector}" not visible after ${waitTimeoutMs}ms`);
                  }
                  logger.info(`[Kernel WAIT] Selector "${step.selector}" appeared.`);
                } else {
                  const sleepMs = waitTimeoutMs; // respect the planner's specified wait time
                  logger.info(`[Kernel WAIT] Sleeping ${sleepMs}ms`);
                  await new Promise(r => setTimeout(r, sleepMs));
                }
                break;
              }

              case 'UPLOAD_FILE': {
                // Uploads a file to a file-input on the page.
                // filePath can be an S3 URL (downloaded to /tmp first) or an absolute local path.
                if (!step.selector) throw new Error('UPLOAD_FILE requires a selector pointing to <input type="file">.');
                if (!step.filePath) throw new Error('UPLOAD_FILE requires a filePath (S3 URL or absolute path).');

                const uploadPage = stagehand.context.activePage() ?? stagehand.context.pages()[0];
                if (!uploadPage) throw new Error('No active page for UPLOAD_FILE.');

                let localPath = step.filePath;

                // If it's an S3/HTTP URL, download it to /tmp first
                if (step.filePath.startsWith('http://') || step.filePath.startsWith('https://')) {
                  const os = await import('os');
                  const fsP = await import('fs/promises');
                  const pathMod = await import('path');
                  const fileName = `${pathMod.default.basename(new URL(step.filePath).pathname)}_${Date.now()}` || `upload_${Date.now()}`;
                  localPath = pathMod.default.join(os.default.tmpdir(), fileName);
                  logger.info(`[Kernel UPLOAD_FILE] Downloading ${step.filePath} → ${localPath}`);
                  const res = await fetch(step.filePath);
                  if (!res.ok) throw new Error(`Failed to download file for upload: ${res.status}`);
                  const buffer = Buffer.from(await res.arrayBuffer());
                  await fsP.writeFile(localPath, buffer);
                }

                logger.info(`[Kernel UPLOAD_FILE] Setting file "${localPath}" on selector "${step.selector}"`);
                await uploadPage.locator(step.selector).setInputFiles(localPath);
                stepResult = { uploaded: true, path: localPath };
                break;
              }

              case 'SCREENSHOT': {
                // Captures a screenshot and uploads to S3, returns a signed HTTPS URL.
                const screenshotPage = stagehand.context.activePage() ?? stagehand.context.pages()[0];
                if (!screenshotPage) throw new Error('No active page for SCREENSHOT.');
                logger.info(`[Kernel SCREENSHOT] Capturing page screenshot.`);
                const screenshotBuffer = await screenshotPage.screenshot({ type: 'png' });
                const key = `screenshots/${tenantId}/${Date.now()}.png`;
                const s3Url = await S3Service.uploadBufferAndGetSignedUrl(screenshotBuffer, key, 'image/png');
                logger.info(`[Kernel SCREENSHOT] Uploaded to ${s3Url}`);
                stepResult = { screenshotUrl: s3Url };
                break;
              }

              case 'GET_PAGE_URL': {
                // Returns the current URL — useful after OAuth redirects or async navigation.
                const urlPage = stagehand.context.activePage() ?? stagehand.context.pages()[0];
                if (!urlPage) throw new Error('No active page for GET_PAGE_URL.');
                const currentUrl = urlPage.url();
                logger.info(`[Kernel GET_PAGE_URL] Current URL: ${currentUrl}`);
                stepResult = { url: currentUrl };
                break;
              }
            }
            break;

          } catch (error: any) {
            retryCount++;
            const errorMsg = error.message || String(error);
            logger.warn(`[Step Error] Retry ${retryCount}/${MAX_STEP_RETRIES}: ${errorMsg}`);
            logger.debug(`[Step Error Payload] ${JSON.stringify(error, Object.getOwnPropertyNames(error))}`);

            if (retryCount >= MAX_STEP_RETRIES) {
              logger.error(`[Step Final Failure] Max retries exceeded for step: ${step.action}`);
              throw error;
            }
            await new Promise(r => setTimeout(r, 1000));
          }
        }
        // 6. Smart Result Merging: Accumulate intelligence without overwriting with nulls/empty objects
        if (stepResult && typeof stepResult === 'object' && Object.keys(stepResult).length > 0) {
            // Guard: If the new result has data: null but we already have data, don't overwrite.
            const isNullExtraction = step.action === 'EXTRACT' && stepResult.data === null;
            
            if (isNullExtraction && (finalResult.data || finalResult.analysis)) {
                logger.info(`[Kernel Result] Guarded against null extraction overwrite.`);
            } else {
                finalResult = { ...finalResult, ...stepResult };
                logger.info(`[Kernel Result] Buffer updated: ${redactSecrets(JSON.stringify(finalResult).substring(0, 200), stepVariables)}...`);
            }
        }
      }

      // 6. Cleanup — close Stagehand client then terminate the Browserbase session.
      try {
        await prisma.sessionRecord.upsert({
          where: { browserSessionId: session.id },
          update: { updatedAt: new Date(), status: 'COMPLETED' },
          create: { tenantId, browserSessionId: session.id, status: 'COMPLETED' }
        });
        await stagehand.close();
        await BrowserbaseFactory.terminateSession(session.id);
      } catch (e) { }

      return {
        success: true,
        extractedVisualData: finalResult,
        resolvedSessionId: session.id,
        replayUrl: `https://browserbase.com/sessions/${session.id}`
      };

    } catch (error: any) {
      const errorMsg = error.message || String(error);
      logger.error(`[Browser Kernel Final Failure] ${errorMsg}`);
      logger.error(`[Full Error Payload] ${JSON.stringify(error, Object.getOwnPropertyNames(error))}`);
      logger.debug(`[Error Stack] ${error.stack}`);

      if (session?.id) {
        await prisma.sessionRecord.upsert({
          where: { browserSessionId: session.id },
          update: { updatedAt: new Date(), status: 'FAILED' },
          create: { tenantId, browserSessionId: session.id, status: 'FAILED' }
        }).catch(() => { });
        await BrowserbaseFactory.terminateSession(session.id);
      }
      throw error;
    }
  }
}
