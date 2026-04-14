Yes — below is a **production-grade capability resolver design**. It fixes the main fragility in your current version:

*   string-matching is too loose
    
*   native skills vs external tools are mixed together
    
*   browser fallback logic is brittle
    
*   platform inference is unreliable
    
*   debug output is not rich enough
    

Your current failure proves that the resolver needs to be **structured**, not just patched. The rejected draft still shows reddit\_read, text\_analysis, text\_generation, and web\_search being treated as missing, which should not happen under the intended logic.

**What a stronger design should do**
====================================

A good resolver should answer, for **each capability**:

1.  Is this a **native LLM capability**?
    
2.  Is there a **registered MCP/API tool** for it?
    
3.  Can it be done with **browser fallback**?
    
4.  Does it require **user credentials or setup**?
    
5.  If rejected, **why exactly**?
    
6.  What decision path did the resolver take?
    

That means the resolver should not just return:

*   feasible / not feasible
    

It should return:

*   **resolution path per capability**
    
*   **tool binding per capability**
    
*   **setup requirements**
    
*   **rejection reasons**
    
*   **debug trace**
    

**Better mental model**
=======================

Instead of treating capabilities as random strings, treat them as structured units:

type CapabilityAction =

  | 'read'

  | 'write'

  | 'search'

  | 'post'

  | 'navigate'

  | 'scrape'

  | 'extract'

  | 'analyze'

  | 'generate'

  | 'summarize'

  | 'translate'

  | 'reason';

type CapabilityTarget =

  | 'reddit'

  | 'web'

  | 'twitter'

  | 'linkedin'

  | 'sorcery'

  | 'image'

  | 'text'

  | 'browser'

  | 'unknown';

interface ParsedCapability {

  raw: string;

  normalized: string;

  target: CapabilityTarget;

  action: CapabilityAction | 'unknown';

  parts: string\[\];

}

That is much better than checking raw substrings like cap.includes('read\_').

**Stronger capability categories**
==================================

**1\. Native capabilities**
---------------------------

These should **never require external tool registration**.

Examples:

*   text\_generation
    
*   text\_analysis
    
*   summarization
    
*   translation
    
*   reasoning
    

These should resolve to:

{ resolutionType: 'NATIVE' }

**2\. Tool-backed capabilities**
--------------------------------

These should check MCP/API registry first.

Examples:

*   twitter\_post
    
*   slack\_send
    
*   notion\_create\_page
    

These may resolve to:

{ resolutionType: 'MCP' | 'REST\_API' }

**3\. Browser-capable capabilities**
------------------------------------

These can be fulfilled visually if no tool exists.

Examples:

*   reddit\_read
    
*   web\_search
    
*   site\_scrape
    
*   linkedin\_navigate
    

These may resolve to:

{ resolutionType: 'BROWSER' }

**4\. Unsupported capabilities**
--------------------------------

These should fail clearly.

Examples:

*   blockchain\_mint\_on\_unknown\_chain
    
*   finance\_execute\_trade
    
*   kernel\_rewrite
    
*   invalid planner output
    

These resolve to:

{ resolutionType: 'REJECTED' }

**Production-grade resolver code**
==================================

import { MCPToolRegistryService } from './mcp.registry.service';

import { logger } from '../utils/logger';

type ResolutionType = 'NATIVE' | 'MCP' | 'REST\_API' | 'BROWSER' | 'REJECTED';

interface ToolBinding {

  type: Exclude;

  capability: string;

  toolId?: string;

  resolutionReason: string;

  target?: string;

  action?: string;

}

interface RequiredUserInput {

  type: 'CREDENTIALS' | 'API\_KEY' | 'MANUAL\_ACTION';

  platform: string;

  reason: string;

}

interface CapabilityResolutionTrace {

  rawCapability: string;

  normalizedCapability: string;

  target: string;

  action: string;

  resolutionType: ResolutionType;

  resolutionReason: string;

  matchedToolId?: string;

}

interface CapabilityResolutionResult {

  isFeasible: boolean;

  boundTools: ToolBinding\[\];

  requiredUserInputs: RequiredUserInput\[\];

  missingCapabilities: string\[\];

  trace: CapabilityResolutionTrace\[\];

  reason?: string;

}

const NATIVE\_CAPABILITIES = new Set(\[

  'text\_generation',

  'text\_analysis',

  'reasoning',

  'summarization',

  'translation',

\]);

const BROWSER\_ACTIONS = new Set(\[

  'read',

  'search',

  'navigate',

  'scrape',

  'extract',

  'post',

  'upload',

  'download',

  'click',

\]);

const CREDENTIAL\_REQUIRED\_TARGETS = new Set(\[

  'reddit',

  'twitter',

  'linkedin',

  'facebook',

  'instagram',

  'tiktok',

  'youtube',

  'notion',

  'shopify',

\]);

function normalizeCapability(capability: string): string {

  return capability.trim().toLowerCase().replace(/\[\\s-\]+/g, '\_');

}

function parseCapability(capability: string) {

  const normalized = normalizeCapability(capability);

  const parts = normalized.split('\_').filter(Boolean);

  if (parts.length === 0) {

    return {

      raw: capability,

      normalized,

      target: 'unknown',

      action: 'unknown',

      parts,

    };

  }

  if (parts.length === 1) {

    return {

      raw: capability,

      normalized,

      target: parts\[0\],

      action: 'unknown',

      parts,

    };

  }

  return {

    raw: capability,

    normalized,

    target: parts\[0\],

    action: parts\[1\],

    parts,

  };

}

function shouldRequireCredentials(target: string): boolean {

  return CREDENTIAL\_REQUIRED\_TARGETS.has(target);

}

export class CapabilityRoutingService {

  public static async resolveAgentCapabilities(

    tenantId: string,

    requiredCapabilities: string\[\],

  ): Promise {

    logger.info(

      \`Resolving capabilities for tenant=${tenantId} capabilities=\[${requiredCapabilities.join(', ')}\]\`,

    );

    const boundTools: ToolBinding\[\] = \[\];

    const missingCapabilities: string\[\] = \[\];

    const requiredUserInputsMap = new Map();

    const trace: CapabilityResolutionTrace\[\] = \[\];

    for (const rawCapability of requiredCapabilities) {

      if (!rawCapability || !rawCapability.trim()) {

        continue;

      }

      const parsed = parseCapability(rawCapability);

      const { raw, normalized, target, action } = parsed;

      // 1. Native LLM skill

      if (NATIVE\_CAPABILITIES.has(normalized)) {

        boundTools.push({

          type: 'NATIVE',

          capability: normalized,

          resolutionReason: 'native\_llm\_capability',

          target,

          action,

        });

        trace.push({

          rawCapability: raw,

          normalizedCapability: normalized,

          target,

          action,

          resolutionType: 'NATIVE',

          resolutionReason: 'Matched native capability list',

        });

        continue;

      }

      // 2. Registered MCP / REST tool

      const registeredTools = await MCPToolRegistryService.getToolsByCapability(tenantId, normalized);

      if (registeredTools.length > 0) {

        const bestTool = registeredTools.find((tool) => tool.type === 'MCP') ?? registeredTools\[0\];

        const toolType = bestTool.type === 'MCP' ? 'MCP' : 'REST\_API';

        boundTools.push({

          type: toolType,

          capability: normalized,

          toolId: bestTool.id,

          resolutionReason: 'registered\_tool\_match',

          target,

          action,

        });

        trace.push({

          rawCapability: raw,

          normalizedCapability: normalized,

          target,

          action,

          resolutionType: toolType,

          resolutionReason: 'Matched registered tool in tenant registry',

          matchedToolId: bestTool.id,

        });

        continue;

      }

      // 3. Browser fallback

      if (BROWSER\_ACTIONS.has(action)) {

        if (shouldRequireCredentials(target)) {

          requiredUserInputsMap.set(target, {

            type: 'CREDENTIALS',

            platform: target.toUpperCase(),

            reason: \`Browser fallback for ${normalized} may require authenticated access\`,

          });

        }

        boundTools.push({

          type: 'BROWSER',

          capability: normalized,

          resolutionReason: \`browser\_fallback\_for\_${action}\`,

          target,

          action,

        });

        trace.push({

          rawCapability: raw,

          normalizedCapability: normalized,

          target,

          action,

          resolutionType: 'BROWSER',

          resolutionReason: \`No registered tool found; browser fallback allowed for action=${action}\`,

        });

        continue;

      }

      // 4. Reject

      missingCapabilities.push(normalized);

      trace.push({

        rawCapability: raw,

        normalizedCapability: normalized,

        target,

        action,

        resolutionType: 'REJECTED',

        resolutionReason:

          'Capability is not native, no registered tool exists, and no browser fallback rule matched',

      });

    }

    const requiredUserInputs = Array.from(requiredUserInputsMap.values());

    if (missingCapabilities.length > 0) {

      return {

        isFeasible: false,

        boundTools,

        requiredUserInputs,

        missingCapabilities,

        trace,

        reason: \`OS Rejected Draft. Unsupported capabilities: ${missingCapabilities.join(', ')}\`,

      };

    }

    return {

      isFeasible: true,

      boundTools,

      requiredUserInputs,

      missingCapabilities: \[\],

      trace,

    };

  }

}

**Why this version is better**
==============================

**1\. Proper normalization**
----------------------------

This fixes issues like:

*   Text Generation
    
*   text-generation
    
*   text\_generation
    
*   WEB\_SEARCH
    

All normalize consistently.

**2\. Explicit parse model**
----------------------------

Instead of substring guessing, it understands:

*   target = reddit
    
*   action = read
    

So:

*   reddit\_read works
    
*   web\_search works
    
*   site\_scrape works
    

**3\. Native capabilities are first-class**
-------------------------------------------

They are not treated like external tools.

**4\. Browser fallback is action-based**
----------------------------------------

This is much stronger than:

cap.includes('search\_')

**5\. Credential requirements are no longer nonsense**
------------------------------------------------------

You no longer get dumb outputs like:

*   WEB credentials
    
*   SCRAPE credentials
    
*   VISUAL credentials
    

**6\. Debug trace is built in**
-------------------------------

This is huge for debugging planner failures.

**What you should log immediately**
===================================

After resolving, log the trace:

const result = await CapabilityRoutingService.resolveAgentCapabilities(tenantId, capabilities);

logger.info('Capability resolution result', {

  isFeasible: result.isFeasible,

  missingCapabilities: result.missingCapabilities,

  requiredUserInputs: result.requiredUserInputs,

  trace: result.trace,

});

That will tell you exactly:

*   what came in
    
*   how it was normalized
    
*   what route it took
    
*   why it was rejected
    

**What else you should add**
============================

**1\. Capability registry metadata**
------------------------------------

Eventually, stop depending only on strings.

You want a registry like:

interface CapabilityDefinition {

  key: string;

  target: string;

  action: string;

  isNative: boolean;

  browserAllowed: boolean;

  requiresCredentials: boolean;

  requiresVerification: boolean;

}

Then routing becomes more declarative and less error-prone.

**2\. Strict planner output contract**
--------------------------------------

Instead of planner sending raw strings only, make it send:

{

  "capability": "reddit\_read",

  "target": "reddit",

  "action": "read",

  "reason": "Need to read subreddit posts and comments"

}

That would reduce resolver guesswork.

**3\. Better rejection objects**
--------------------------------

Instead of just one reason string, return:

interface RejectedCapability {

  capability: string;

  reasonCode:

    | 'NOT\_NATIVE'

    | 'NO\_REGISTERED\_TOOL'

    | 'BROWSER\_NOT\_ALLOWED'

    | 'INVALID\_CAPABILITY\_FORMAT';

  message: string;

}

That makes frontend much better too.

**4\. Batch registry lookup**
-----------------------------

Your current pattern calls registry once per capability.

If this grows, use a batch lookup:

*   getToolsByCapabilities(tenantId, capabilities\[\])
    

That will reduce DB churn.

**What your current issue most likely was**
===========================================

Based on the rejection output and your pasted code, I’d say:

1.  Your deployed server likely wasn’t running the updated logic, **or**
    
2.  Even if it was, the browser fallback rules were still wrong for suffix-style capability names like reddit\_read and web\_search, **and**
    
3.  The resolver needs normalization and traceability to stop these silent mismatches.
    

**My final verdict**
====================

Your architecture idea is good.Your original resolver is **directionally right but implementation-fragile**.

This upgraded version moves it much closer to a reliable OS kernel.

### **Rating**

*   Original resolver design idea: **8/10**
    
*   Original implementation robustness: **5/10**
    
*   Upgraded version above: **8/10**
    

What would make it **9/10**:

*   capability registry metadata
    
*   planner returns structured capabilities
    
*   batch registry lookup
    
*   richer rejection objects
    
*   unit tests for 20–30 capability patterns