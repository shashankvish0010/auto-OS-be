Here’s a clean **remote-only browser action architecture** for **Browserbase + Stagehand**, designed for hard sites like Higgsfield.

---

# 1. System shape

Think of it as 6 layers:

1. **API / Workflow Orchestrator**
2. **Run State Machine**
3. **Remote Browser Session Layer**
4. **Deterministic Runtime Layer**
5. **Agent / Skill Layer**
6. **Telemetry + Recovery Layer**

The key idea is:

* **Browserbase** gives you remote browser sessions
* **Stagehand** gives you intelligent interaction
* **your system** decides state, recovery, verification, and orchestration

---

# 2. Core services

## A. `WorkflowOrchestratorService`

Top-level entrypoint for a task.

### Responsibilities

* accept user goal
* create workflow run
* choose adapter
* start state machine
* dispatch steps
* persist outputs
* return final result

### Example inputs

* tenantId
* goal
* targetPlatform
* credentialsRef
* assets
* executionMode

### Example outputs

* runId
* status
* artifacts
* logs
* final result payload

---

## B. `RunStateMachineService`

This is the brain of execution control.

### Responsibilities

* own the lifecycle of a run
* transition between states
* prevent loops
* decide retries / escalations
* decide when to fail, wait, or continue

This should be code-driven, not LLM-driven.

---

## C. `BrowserSessionService`

Wrapper around Browserbase.

### Responsibilities

* create session
* resume session
* close session
* terminate dead session
* persist session metadata
* associate session with workflow run
* optionally reuse logged-in session

### Methods

* `createSession(runId, tenantId, options)`
* `attachSession(sessionId)`
* `releaseSession(sessionId)`
* `terminateSession(sessionId)`
* `markSessionHealthy(sessionId)`
* `markSessionFailed(sessionId, reason)`

### Stored metadata

* sessionId
* browserbase project/session info
* contextId
* tenantId
* runId
* current url
* auth status
* last successful action
* failure count
* screenshots/video refs

---

## D. `BrowserRuntimeService`

Deterministic utilities that operate inside the remote browser.

### Responsibilities

* navigate
* wait for app stability
* detect overlays
* dismiss overlays
* wait for selector
* wait for DOM quiet
* capture page state
* classify common conditions

### Methods

* `gotoAndStabilize(url)`
* `waitForHydration()`
* `waitForDomQuiet()`
* `dismissOverlays()`
* `capturePageSnapshot()`
* `getCurrentUrl()`
* `reloadAndRecover()`
* `isPageBlocked()`
* `detectCaptcha()`
* `detectOtp()`

This is where reliability comes from.

---

## E. `AuthService`

Dedicated login/auth subsystem.

### Responsibilities

* discover login route
* execute login
* verify auth success
* classify auth failures
* handle OTP branch
* persist authenticated context

### Methods

* `resolveLoginEntry(adapter)`
* `performLogin(credentials)`
* `verifyAuthenticated(adapter)`
* `classifyAuthFailure()`
* `submitOtp(code)`
* `persistAuthenticatedSession()`

### Auth outcome enum

* `AUTHENTICATED`
* `OTP_REQUIRED`
* `CAPTCHA_REQUIRED`
* `INVALID_CREDENTIALS`
* `BLOCKED_BY_OVERLAY`
* `ANTI_BOT_CHALLENGE`
* `AUTH_PAGE_NOT_READY`
* `UNKNOWN_AUTH_FAILURE`

---

## F. `SkillRegistryService`

Reusable browser skills.

A skill is a bounded unit of intelligent browser work.

### Example skills

* `FindLoginEntrySkill`
* `DismissOverlaySkill`
* `FindComposerSkill`
* `UploadAssetSkill`
* `ClickGenerateSkill`
* `WaitForGenerationSkill`
* `ExtractOutputSkill`
* `RecoverFromDeadEndSkill`

### Responsibilities

* register skills
* pick skill by task/state
* expose skill metadata
* keep skills reusable across platforms

---

## G. `AgentExecutionService`

Where Stagehand gets used.

### Responsibilities

* run Stagehand on a narrow goal
* choose mode: DOM / hybrid / fallback
* enforce max steps
* produce structured result
* never own the full run lifecycle

### Methods

* `runSkill(skillName, context)`
* `runDomAgent(task)`
* `runHybridAgent(task)`
* `runFallbackVisualAgent(task)`

### Important

This service should return structured results like:

```ts
type SkillResult = {
  success: boolean;
  status: "COMPLETE" | "BLOCKED" | "FAILED" | "WAITING";
  observedState: string;
  currentUrl?: string;
  screenshotUrl?: string;
  extractedData?: Record<string, any>;
  failureReason?: string;
  nextRecommendedAction?: string;
};
```

---

## H. `AdapterService`

Platform-aware hints without hardcoding brittle flows.

### Adapter types

* `genericSaaSAdapter`
* `creativeStudioAdapter`
* `socialMediaAdapter`
* `uploadAndGenerateAdapter`

For Higgsfield, use:

* `creativeStudioAdapter`

### Adapter example

```ts
type PlatformAdapter = {
  name: string;
  homepageUrl: string;
  loginHints: {
    candidateRoutes: string[];
    loginSignals: string[];
    loggedInSignals: string[];
  };
  generationHints: {
    workspaceSignals: string[];
    generatingSignals: string[];
    completionSignals: string[];
    outputSignals: string[];
  };
  recoveryHints: {
    commonOverlayTexts: string[];
    likelyDeadEnds: string[];
  };
};
```

The adapter should guide recovery and verification, not replace reasoning.

---

## I. `RecoveryService`

Handles failures in a disciplined way.

### Responsibilities

* classify failures
* decide retry vs reload vs mode switch
* avoid infinite loops
* escalate intelligently

### Recovery ladder

1. retry same action once
2. dismiss overlays + retry
3. reload page
4. re-stabilize
5. switch DOM → hybrid
6. navigate alternative path
7. reopen session
8. fail with classified reason

### Failure types

* page not ready
* overlay blocked
* selector ambiguity
* auth failure
* anti-bot
* network failure
* proxy/domain issue
* generation timeout
* output missing
* unknown UI state

---

## J. `TelemetryService`

You need this badly if you want coworker-like quality.

### Responsibilities

* log each state transition
* log each browser action
* capture screenshots at checkpoints
* capture HTML/DOM excerpt on failures
* store URL history
* store model/tool decisions
* generate run replay

### Store

* run timeline
* session timeline
* step inputs/outputs
* screenshots
* status changes
* failure classifications

---

# 3. Suggested data model

## `workflow_runs`

```ts
{
  id,
  tenantId,
  goal,
  platform,
  status,
  currentState,
  adapterName,
  sessionId,
  resultJson,
  errorCode,
  startedAt,
  finishedAt
}
```

## `workflow_steps`

```ts
{
  id,
  runId,
  stepType,
  stateBefore,
  stateAfter,
  toolUsed,
  skillName,
  actionSummary,
  status,
  retryCount,
  screenshotUrl,
  extractedJson,
  errorMessage,
  createdAt
}
```

## `browser_sessions`

```ts
{
  id,
  runId,
  tenantId,
  browserbaseSessionId,
  contextId,
  currentUrl,
  authStatus,
  lastHeartbeatAt,
  closedAt
}
```

## `action_required`

```ts
{
  id,
  runId,
  type, // OTP_REQUIRED, CAPTCHA_REQUIRED, USER_DECISION
  status,
  payloadJson,
  resolvedAt
}
```

---

# 4. State machine

This is the most important part.

## Main run states

```ts
enum RunState {
  INIT = "INIT",
  ACQUIRE_SESSION = "ACQUIRE_SESSION",
  OPEN_PLATFORM = "OPEN_PLATFORM",
  STABILIZE_PAGE = "STABILIZE_PAGE",
  DISMISS_OVERLAYS = "DISMISS_OVERLAYS",

  CHECK_AUTH_STATE = "CHECK_AUTH_STATE",
  RESOLVE_LOGIN_ENTRY = "RESOLVE_LOGIN_ENTRY",
  EXECUTE_LOGIN = "EXECUTE_LOGIN",
  VERIFY_AUTH = "VERIFY_AUTH",
  WAIT_FOR_OTP = "WAIT_FOR_OTP",

  NAVIGATE_TO_WORKSPACE = "NAVIGATE_TO_WORKSPACE",
  PREPARE_TASK_CONTEXT = "PREPARE_TASK_CONTEXT",
  EXECUTE_SKILL = "EXECUTE_SKILL",
  WAIT_FOR_ASYNC_RESULT = "WAIT_FOR_ASYNC_RESULT",
  VERIFY_OUTPUT = "VERIFY_OUTPUT",
  EXTRACT_RESULT = "EXTRACT_RESULT",

  RECOVER = "RECOVER",
  COMPLETE = "COMPLETE",
  FAILED = "FAILED",
  HUMAN_ACTION_REQUIRED = "HUMAN_ACTION_REQUIRED"
}
```

---

# 5. High-level transition flow

## Happy path

```text
INIT
→ ACQUIRE_SESSION
→ OPEN_PLATFORM
→ STABILIZE_PAGE
→ DISMISS_OVERLAYS
→ CHECK_AUTH_STATE
   → if already logged in: NAVIGATE_TO_WORKSPACE
   → else: RESOLVE_LOGIN_ENTRY
→ EXECUTE_LOGIN
→ VERIFY_AUTH
   → if success: NAVIGATE_TO_WORKSPACE
   → if otp: WAIT_FOR_OTP
   → if fail: RECOVER
→ PREPARE_TASK_CONTEXT
→ EXECUTE_SKILL
→ WAIT_FOR_ASYNC_RESULT
→ VERIFY_OUTPUT
→ EXTRACT_RESULT
→ COMPLETE
```

---

# 6. Auth sub-state machine

This should be separate internally.

```ts
enum AuthState {
  UNKNOWN = "UNKNOWN",
  PUBLIC_PAGE = "PUBLIC_PAGE",
  LOGIN_ENTRY_FOUND = "LOGIN_ENTRY_FOUND",
  LOGIN_FORM_READY = "LOGIN_FORM_READY",
  CREDENTIALS_SUBMITTED = "CREDENTIALS_SUBMITTED",
  OTP_REQUIRED = "OTP_REQUIRED",
  CAPTCHA_REQUIRED = "CAPTCHA_REQUIRED",
  AUTHENTICATED = "AUTHENTICATED",
  INVALID_CREDENTIALS = "INVALID_CREDENTIALS",
  AUTH_FAILED = "AUTH_FAILED"
}
```

## Auth transitions

```text
UNKNOWN
→ PUBLIC_PAGE
→ LOGIN_ENTRY_FOUND
→ LOGIN_FORM_READY
→ CREDENTIALS_SUBMITTED
   → AUTHENTICATED
   → OTP_REQUIRED
   → CAPTCHA_REQUIRED
   → INVALID_CREDENTIALS
   → AUTH_FAILED
```

---

# 7. Execution sub-state machine

For actual task actions.

```ts
enum ExecutionState {
  IDLE = "IDLE",
  CONTEXT_READY = "CONTEXT_READY",
  SKILL_SELECTED = "SKILL_SELECTED",
  ACTION_RUNNING = "ACTION_RUNNING",
  WAITING_FOR_GENERATION = "WAITING_FOR_GENERATION",
  OUTPUT_VISIBLE = "OUTPUT_VISIBLE",
  RESULT_EXTRACTED = "RESULT_EXTRACTED",
  EXECUTION_FAILED = "EXECUTION_FAILED"
}
```

---

# 8. Recovery state machine

```ts
enum RecoveryState {
  NONE = "NONE",
  RETRY_ACTION = "RETRY_ACTION",
  DISMISS_AND_RETRY = "DISMISS_AND_RETRY",
  RELOAD_PAGE = "RELOAD_PAGE",
  SWITCH_MODE = "SWITCH_MODE",
  ALTERNATIVE_PATH = "ALTERNATIVE_PATH",
  REOPEN_SESSION = "REOPEN_SESSION",
  TERMINAL_FAILURE = "TERMINAL_FAILURE"
}
```

## Recovery rules

Use a simple escalation counter:

```ts
type RecoveryPolicy = {
  sameActionRetries: 1;
  overlayRetries: 1;
  reloadRetries: 1;
  modeSwitches: 2; // dom -> hybrid -> visual fallback
  sessionRestarts: 1;
};
```

---

# 9. Execution policy

This is how every step should run.

## Step execution contract

Every step should return:

```ts
type StepExecutionResult = {
  success: boolean;
  nextState: RunState;
  pageState: {
    url?: string;
    title?: string;
    authState?: string;
    overlayPresent?: boolean;
    appReady?: boolean;
    outputReady?: boolean;
  };
  artifacts?: {
    screenshotUrl?: string;
    htmlDumpUrl?: string;
    videoUrl?: string;
  };
  classification?: {
    failureType?: string;
    confidence?: number;
  };
  extractedData?: Record<string, any>;
};
```

This lets your state machine decide what happens next.

---

# 10. Mode escalation strategy

Do not start with the most expensive/intelligent mode.

## Order

1. **deterministic runtime**
2. **Stagehand DOM**
3. **Stagehand hybrid**
4. **visual/CUA-like fallback**

## Example

* Can I locate the button deterministically? use code
* DOM is messy but semantic? use DOM agent
* canvas-like weird UI? use hybrid
* only image-like interaction works? use final visual fallback

This keeps cost and fragility lower.

---

# 11. Higgsfield adapter sketch

For your exact use case, I’d define something like:

```ts
const higgsfieldAdapter: PlatformAdapter = {
  name: "higgsfield",
  homepageUrl: "https://higgsfield.ai",
  loginHints: {
    candidateRoutes: [
      "https://higgsfield.ai",
      "https://higgsfield.ai/profile"
    ],
    loginSignals: [
      "sign in",
      "login",
      "continue with email",
      "email",
      "password"
    ],
    loggedInSignals: [
      "profile",
      "account",
      "logout",
      "workspace",
      "flow"
    ]
  },
  generationHints: {
    workspaceSignals: [
      "generate",
      "create",
      "prompt",
      "upload",
      "seedance",
      "flow"
    ],
    generatingSignals: [
      "generating",
      "rendering",
      "processing",
      "loading"
    ],
    completionSignals: [
      "download",
      "share",
      "open",
      "result",
      "video ready"
    ],
    outputSignals: [
      "video",
      "image",
      "download link",
      "share link"
    ]
  },
  recoveryHints: {
    commonOverlayTexts: [
      "close",
      "dismiss",
      "no thanks",
      "skip"
    ],
    likelyDeadEnds: [
      "pricing",
      "marketing page",
      "newsletter modal"
    ]
  }
};
```

Not hardcoded.
Just useful hints.

---

# 12. Recommended service-to-service flow

## Example sequence

### `WorkflowOrchestratorService.startRun()`

* create run
* resolve platform adapter
* state = `ACQUIRE_SESSION`

### `RunStateMachineService.tick(runId)`

* load run
* switch on current state
* call correct service
* persist next state
* schedule next tick

### Example

* `ACQUIRE_SESSION` → `BrowserSessionService.createSession`
* `OPEN_PLATFORM` → `BrowserRuntimeService.gotoAndStabilize`
* `CHECK_AUTH_STATE` → `AuthService.verifyAuthenticated`
* `EXECUTE_SKILL` → `AgentExecutionService.runSkill`
* `RECOVER` → `RecoveryService.recover`

This can be event-driven or queue-based.

---

# 13. Queue design

For scale, use queues.

## Suggested queues

* `workflow-run-queue`
* `browser-step-queue`
* `otp-resolution-queue`
* `recovery-queue`
* `telemetry-upload-queue`

Each run should be resumable and idempotent.

---

# 14. What not to do

Do not:

* run one giant agent prompt for the whole goal
* let Stagehand decide final workflow success
* mix auth and task execution in one uncontrolled loop
* rely only on natural language like “looks done”
* keep recovery logic inside prompts
* keep retry logic inside agent reasoning

That is exactly what makes systems feel flaky.

---

# 15. Minimal class sketch

```ts
class WorkflowOrchestratorService {
  async startRun(input: StartRunInput): Promise<Run> {}
}

class RunStateMachineService {
  async tick(runId: string): Promise<void> {}
  async transition(runId: string, nextState: RunState): Promise<void> {}
}

class BrowserSessionService {
  async createSession(runId: string): Promise<BrowserSession> {}
  async attachSession(sessionId: string): Promise<any> {}
  async closeSession(sessionId: string): Promise<void> {}
}

class BrowserRuntimeService {
  async gotoAndStabilize(session: any, url: string): Promise<void> {}
  async dismissOverlays(session: any): Promise<void> {}
  async captureSnapshot(session: any): Promise<PageSnapshot> {}
}

class AuthService {
  async checkAuthState(session: any, adapter: PlatformAdapter): Promise<AuthState> {}
  async login(session: any, credentials: Credentials, adapter: PlatformAdapter): Promise<AuthState> {}
  async submitOtp(session: any, otp: string): Promise<AuthState> {}
}

class AgentExecutionService {
  async runSkill(session: any, skill: string, ctx: SkillContext): Promise<SkillResult> {}
}

class RecoveryService {
  async classifyFailure(input: FailureInput): Promise<FailureClassification> {}
  async recover(run: Run, failure: FailureClassification): Promise<RunState> {}
}
```

---

# 16. Final recommended flow for your build

If I were building your remote-only system, I would implement in this order:

### Phase 1

* `BrowserSessionService`
* `BrowserRuntimeService`
* `RunStateMachineService`
* `TelemetryService`

### Phase 2

* `AuthService`
* `RecoveryService`
* structured step results

### Phase 3

* `SkillRegistryService`
* `AgentExecutionService`
* adapters for difficult sites

### Phase 4

* OTP/CAPTCHA human-action bridge
* mode escalation
* reusable creative-platform adapter set

---

# 17. Blunt summary

Your ideal architecture is:

**remote browser infra**
→ Browserbase

**bounded intelligent interaction**
→ Stagehand

**actual robustness**
→ your state machine + runtime helpers + adapters + recovery engine

That is the exact path to making background browser action feel reliable.

I can turn this into a **real folder structure + TypeScript interfaces + BullMQ job design** next.
