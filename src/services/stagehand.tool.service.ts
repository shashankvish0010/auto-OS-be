
import { Stagehand } from "@browserbasehq/stagehand";
import { z } from "zod";
import { logger } from "../utils/logger";
import { DynamicTool } from "@langchain/core/tools";
import { S3Service } from "./s3.service";

export class StagehandToolService {
  /**
   * Centralized browser toolkit for LangChain ReAct agents.
   *
   * Tools provided:
   *   navigate        — go to a URL
   *   act             — natural language page interaction
   *   extract         — structured data extraction
   *   observe         — discover interactive elements
   *   upload_file     — set files on <input type="file"> (handles S3 URLs and local paths)
   *   wait_for_element — poll until a CSS/XPath selector is visible (for async generation flows)
   *   screenshot      — capture current page, upload to S3, return URL
   *   get_page_url    — return current URL (useful after redirects/OAuth)
   */
  public static async getToolkit(
    stagehand: Stagehand,
    variables?: Record<string, any>,
    tenantId?: string
  ): Promise<{ tools: DynamicTool[] }> {
    // Utility: Resilient action wrapper
    // Must be defined before use in DynamicTool declarations
    // Serialize all tool calls to prevent concurrent Stagehand operations
    let toolLock = Promise.resolve();
    const withLock = async <T>(fn: () => Promise<T>): Promise<T> => {
      const next = toolLock.then(fn);
      toolLock = next.then(() => { }).catch(() => { });
      return next;
    };

    const resilientAction = async <T>({
      actionFn,
      verifyFn,
      retries = 2,
      screenshotOnFail = true,
      errorSelector,
      successSelector,
      label = ''
    }: {
      actionFn: () => Promise<T>,
      verifyFn: () => Promise<boolean>,
      retries?: number,
      screenshotOnFail?: boolean,
      errorSelector?: string,
      successSelector?: string,
      label?: string
    }): Promise<T | { success: boolean }> => {
      let lastError;
      for (let attempt = 0; attempt <= retries; attempt++) {
        try {
          const ACTION_TIMEOUT_MS = 60000; // 60s
          const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error(`Action ${label} timed out after 60s`)), ACTION_TIMEOUT_MS)
          );

          const result = await Promise.race([withLock(actionFn), timeoutPromise]) as T;
          const verified = await verifyFn();
          if (verified) return result ?? { success: true };
          throw new Error('Post-action verification failed');
        } catch (err: any) {
          lastError = err;
          logger.warn(`[BrowserTool:Error] ${label} attempt ${attempt + 1}/${retries + 1} failed: ${err.message}`);

          if (screenshotOnFail) {
            try {
              const buffer = await getPage().screenshot({ type: 'png' });
              const key = `screenshots/resilient/${label || 'fail'}_${Date.now()}.png`;
              await S3Service.uploadBufferAndGetSignedUrl(buffer, key, 'image/png');
            } catch { }
          }
          if (attempt < retries) {
            const delay = 500 * (attempt + 1);
            await new Promise(r => setTimeout(r, delay));
          }
        }
      }
      throw new Error(`Resilient action ${label} failed after ${retries + 1} attempts: ${lastError?.message}`);
    };
    logger.info(`[StagehandToolService] Generating browser toolkit.`);

    // Shared helper — always returns the live active page or throws clearly
    const getPage = () => {
      const p = stagehand.context.activePage() ?? stagehand.context.pages()[0];
      if (!p) throw new Error('No active page in session. Call navigate first.');
      return p;
    };

    // -------------------------------------------------------------------------
    // navigate
    // -------------------------------------------------------------------------
    const navigate = new DynamicTool({
      name: "navigate",
      description: "Navigate to a URL. Always call this first before any other tool. Input: the full URL string.",
      func: async (url: string) => {
        return resilientAction({
          actionFn: async () => {
            logger.info(`[BrowserTool:Navigate] → ${url}`);
            await getPage().goto(url, { waitUntil: 'domcontentloaded', timeoutMs: 30000 });
            
            // TIP 4: Settle Pause. Essential for heavy SPAs where networkidle triggers 
            // too early before the JS has rendered the actual buttons/popups.
            await new Promise(r => setTimeout(r, 2000));
            
            try {
              await getPage().waitForLoadState('networkidle', 15000);
            } catch { }
          },
          verifyFn: async () => {
            // Confirm navigation by checking URL and DOM
            const page = getPage();
            const currentUrl = page.url();
            if (!currentUrl.includes(url)) return false;
            // Optionally, check for a successSelector if provided
            return true;
          },
          label: 'navigate',
        });
      },
    });

    // -------------------------------------------------------------------------
    // act
    // -------------------------------------------------------------------------
    const act = new DynamicTool({
      name: "act",
      description: "Perform a natural-language browser action (click, type, select, etc.). Input: plain English instruction. " +
        "For sensitive values (credentials, secrets), use %variable% placeholders — e.g. 'Type %username% in the email field and %password% in the password field'. " +
        "Available placeholders are pre-loaded; do NOT send raw credential values in the instruction.",
      func: async (input: string) => {
        return resilientAction({
          actionFn: async () => {
            let actionText = input;
            let selector: string | undefined;

            // Attempt to parse input as JSON for Fast-Path (Selector) support
            try {
              const parsed = JSON.parse(input);
              actionText = parsed.instruction || parsed.action || input;
              selector = parsed.selector;
            } catch {
              // Not JSON, treat as plain text instruction
            }

            if (selector) {
              logger.info(`[BrowserTool:Act] Fast-Path Execution via selector: ${selector}`);
              // OFFICIAL V3: Use deepLocator for iframe/shadow-dom support
              const locator = (getPage() as any).deepLocator(selector);
              await (locator as any).scrollIntoViewIfNeeded();
              
              // Smart dispatch based on instruction keywords
              const text = actionText.toLowerCase();
              if (text.includes('type') || text.includes('fill') || text.includes('enter')) {
                // Extract value if present in instruction, e.g. "type 'secret' in #box"
                const valueMatch = actionText.match(/['"](.*?)['"]/);
                const value = valueMatch ? valueMatch[1] : variables?.['value'] || '';
                await locator.fill(value);
              } else {
                await locator.click();
              }
              return `Successfully performed action via selector ${selector}`;
            }

            logger.info(`[BrowserTool:Act] Autonomous Execution: ${actionText}`);
            return await stagehand.act(actionText, { variables });
          },
          verifyFn: async () => {
            // Optionally, check for a success toast/banner or DOM change
            // For now, just check page is still alive
            return !!getPage();
          },
          label: 'act',
        });
      },
    });

    // -------------------------------------------------------------------------
    // extract
    // -------------------------------------------------------------------------
    const extract = new DynamicTool({
      name: "extract",
      description: "Extract structured data or text from the current page. Input: plain English description of what to find. " +
        "For simple text extraction, describe what you want (e.g. 'the page title and description'). " +
        "For structured data, prefix your instruction with 'JSON:' followed by a description of the fields you need " +
        "(e.g. 'JSON: array of product names and prices'). Returns a JSON string of the extracted data.",
      func: async (instruction: string) => {
        return resilientAction({
          actionFn: async () => {
            logger.info(`[BrowserTool:Extract] ${instruction}`);
            // Use the same logic as before
            if (instruction.startsWith('JSON:')) {
              const schemaDescription = instruction.slice('JSON:'.length).trim();
              const schema = z.object({ data: z.any().describe(schemaDescription) });
              return await stagehand.extract(instruction, schema);
            } else {
              const schema = z.object({ data: z.string().describe(instruction) });
              return await stagehand.extract(instruction, schema);
            }
          },
          verifyFn: async () => {
            // Optionally, check for extracted data or DOM state
            return !!getPage();
          },
          label: 'extract',
        });
      },
    });

    // -------------------------------------------------------------------------
    // observe
    // -------------------------------------------------------------------------
    const observe = new DynamicTool({
      name: "observe",
      description: "Discover interactive elements on the current page. Input: optional focus instruction.",
      func: async (instruction: string = "") => {
        return withLock(async () => {
          try {
            logger.info(`[BrowserTool:Observe] ${instruction || '(full page)'}`);
            const result = await stagehand.observe(instruction);
            return JSON.stringify(result);
          } catch (error: any) {
            logger.error(`[BrowserTool:Observe] ${error.message}`);
            throw new Error(`Observe failed: ${error.message}`);
          }
        });
      },
    });

    // -------------------------------------------------------------------------
    // upload_file
    // Input JSON: { "selector": "input[type=file]", "filePath": "https://..." }
    // filePath can be an S3/HTTP URL (auto-downloaded to /tmp) or an absolute local path.
    // -------------------------------------------------------------------------
    const uploadFile = new DynamicTool({
      name: "upload_file",
      description: `Upload a file to a file-input element on the page.
Input: JSON string with keys:
  selector  — CSS selector for the <input type="file"> element
  filePath  — S3 URL, HTTP URL, or absolute local path of the file to upload
Example: {"selector": "input[type=file]", "filePath": "https://bucket.s3.amazonaws.com/image.png"}`,
      func: async (input: string) => {
        return withLock(async () => {
          try {
            const { selector, filePath } = JSON.parse(input);
            if (!selector) throw new Error('upload_file requires a selector.');
            if (!filePath) throw new Error('upload_file requires a filePath.');

            let localPath: string = filePath;

            // Auto-download remote URLs to /tmp
            if (filePath.startsWith('http://') || filePath.startsWith('https://')) {
              const os = await import('os');
              const fsP = await import('fs/promises');
              const pathMod = await import('path');
              const fileName = `${pathMod.default.basename(new URL(filePath).pathname)}_${Date.now()}` || `upload_${Date.now()}`;
              localPath = pathMod.default.join(os.default.tmpdir(), fileName);
              logger.info(`[BrowserTool:UploadFile] Downloading ${filePath} → ${localPath}`);
              const res = await fetch(filePath);
              if (!res.ok) throw new Error(`Download failed: ${res.status} ${res.statusText}`);
              await fsP.writeFile(localPath, Buffer.from(await res.arrayBuffer()));
            }

            logger.info(`[BrowserTool:UploadFile] Setting "${localPath}" on "${selector}"`);
            await getPage().locator(selector).setInputFiles(localPath);
            return `File uploaded successfully to ${selector}`;
          } catch (error: any) {
            logger.error(`[BrowserTool:UploadFile] ${error.message}`);
            throw new Error(`File upload failed: ${error.message}`);
          }
        });
      },
    });

    // -------------------------------------------------------------------------
    // wait_for_element
    // Polls until a CSS/XPath selector is visible. Essential for async generation
    // flows (Kling, Runway, Higgsfield, etc.) that produce results after a delay.
    // Input JSON: { "selector": ".video-ready", "timeoutMs": 300000 }
    // -------------------------------------------------------------------------
    const waitForElement = new DynamicTool({
      name: "wait_for_element",
      description: `Wait (poll) until a CSS or XPath selector becomes visible on the page.
Use this after triggering async operations like AI video generation.
Input: JSON string with keys:
  selector   — CSS/XPath selector to wait for
  timeoutMs  — max wait in milliseconds (default: 600000 = 10 minutes)
Example: {"selector": ".generation-complete", "timeoutMs": 600000}`,
      func: async (input: string) => {
        return withLock(async () => {
          try {
            const { selector, timeoutMs = 600000 } = JSON.parse(input);
            if (!selector) throw new Error('wait_for_element requires a selector.');
            
            logger.info(`[BrowserTool:Wait] Official v3 waitForSelector for "${selector}" (timeout: ${timeoutMs}ms)`);
            
            // OFFICIAL V3: Use page.waitForSelector which natively handles iframes/shadow-dom
            // Uses 'timeout' (no Ms) per v3 documentation
            await getPage().waitForSelector(selector, { 
              state: 'visible', 
              timeout: timeoutMs 
            });
            
            logger.info(`[BrowserTool:Wait] "${selector}" appeared.`);
            return `Element "${selector}" is now visible.`;
          } catch (error: any) {
            logger.error(`[BrowserTool:WaitForElement] ${error.message}`);
            throw new Error(`Wait failed (element never appeared): ${error.message}`);
          }
        });
      },
    });

    // -------------------------------------------------------------------------
    // scroll_to_bottom (TIP 10)
    // -------------------------------------------------------------------------
    const scrollToBottom = new DynamicTool({
      name: "scroll_to_bottom",
      description: "Scroll to the absolute bottom of the page. Essential for triggering infinite scroll loading.",
      func: async () => {
        return withLock(async () => {
          logger.info(`[BrowserTool:Scroll] Scrolling to bottom...`);
          await getPage().evaluate(() => {
            window.scrollTo(0, document.body.scrollHeight);
          });
          // Wait a moment for dynamic content to trigger
          await new Promise(r => setTimeout(r, 1500));
          return "Scrolled to bottom of page.";
        });
      },
    });

    // -------------------------------------------------------------------------
    // screenshot
    // Captures the current page and uploads to S3, returning the public URL.
    // Useful for visual inspection, saving reference frames, or debugging.
    // -------------------------------------------------------------------------
    const screenshot = new DynamicTool({
      name: "screenshot",
      description: "Capture a screenshot of the current page and upload it to S3. Returns the S3 URL. Input: optional label string for the filename.",
      func: async (label: string = "") => {
        return withLock(async () => {
          try {
            logger.info(`[BrowserTool:Screenshot] Capturing page.`);
            const buffer = await getPage().screenshot({ type: 'png' });
            const slug = label.replace(/\s+/g, '_').replace(/[^\w-]/g, '').toLowerCase() || 'capture';
            const key = `screenshots/${tenantId ?? 'global'}/${slug}_${Date.now()}.png`;
            const url = await S3Service.uploadBufferAndGetSignedUrl(buffer, key, 'image/png');
            logger.info(`[BrowserTool:Screenshot] Uploaded → ${url}`);
            return url;
          } catch (error: any) {
            logger.error(`[BrowserTool:Screenshot] ${error.message}`);
            throw new Error(`Screenshot failed: ${error.message}`);
          }
        });
      },
    });

    // -------------------------------------------------------------------------
    // get_page_url
    // Returns the current page URL. Use after clicks that trigger navigation,
    // OAuth flows, or redirects to capture the final resolved URL or token.
    // -------------------------------------------------------------------------
    const getPageUrl = new DynamicTool({
      name: "get_page_url",
      description: "Return the current URL of the active page. Use after redirects, OAuth flows, or navigation to get the final URL.",
      func: async (_: string) => {
        return withLock(async () => {
          try {
            const url = getPage().url();
            logger.info(`[BrowserTool:GetPageUrl] ${url}`);
            return url;
          } catch (error: any) {
            logger.error(`[BrowserTool:GetPageUrl] ${error.message}`);
            throw new Error(`Get URL failed: ${error.message}`);
          }
        });
      },
    });

    return {
      tools: [navigate, act, extract, observe, uploadFile, waitForElement, scrollToBottom, screenshot, getPageUrl],
    };
  }
}
