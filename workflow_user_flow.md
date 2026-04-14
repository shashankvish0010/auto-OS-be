# Agent OS: The Task-Workflow Lifecycle (User Flow)

This guide explains how a human's idea travels through the Agent OS to become a completed job.

---

## 1. The Blueprint Phase (Drafting)
The user defines their objective in plain English (e.g., "Build me a marketing campaign and post it to LinkedIn").
- **What the OS does**: An AI "Architect" (gpt-5.2) breaks this down into specific agent roles (e.g., "Market Researcher", "Copywriter", "LinkedIn Poster") and maps them into a directed graph.
- **Visual Output**: The system returns a ReactFlow-compatible blueprint — a graph of nodes and edges — showing how tasks flow between agents.
- **Pre-Flight Check**: The OS immediately tells the user if anything is missing — like a missing LinkedIn login — **before** any work starts, via `feasibilityNotes.requiredInputs`.

## 2. The Credential Provisioning Phase (Vault)
If the draft response flagged missing credentials (`feasibilityNotes.requiredInputs` is non-empty), the user must supply them **before proceeding**.
- **What the OS does**: The user is shown a "Connect Platform" modal for each flagged service (e.g., WinningHunter, CapCut, Slack).
- **The Vault**: Credentials are submitted via `POST /vault/credentials`. The OS encrypts them with AES-256-GCM and stores them in a secure vault — they are **never stored in plaintext**.
- **Hard Lock**: No workflow can be verified or launched until all required credentials are in the Vault.

## 3. The Atomic Commitment Phase (Persistence)
The user reviews the blueprint graph and clicks "Confirm."
- **New Endpoint**: `POST /workflows/commit`
- **What the OS does**: The blueprint is locked and saved as a permanent, versioned record in the database, producing a `workflowVersionId`.
- **This ID is required** to proceed to the Verification and Launch phases.

## 4. The Inspector Phase (Verification)
Before execution, a "Safety Inspector" runs a series of deterministic tests on the saved blueprint.
- **It checks**: Does the Researcher's output schema actually "fit" into the Copywriter's input schema? Are all tool permissions bound?
- **Goal**: This prevents the workflow from breaking halfway through due to a formatting or compatibility error.
- **Output**: A `langgraphHash` is generated — a fingerprint of the compiled graph. If the graph changes, the hash changes, and re-verification is required.

## 5. The Building Phase (Execution)
The "Contractor" (the execution engine) begins the work using **LangGraph** (the logic) and **Trigger.dev** (the durable engine).
- **Step-by-Step**: Each agent performs its task in order. If a step takes 10 minutes (like searching the web), the system "sleeps" and wakes up exactly when it's done — never consuming resources while waiting.
- **Human Help**: If a worker hits a wall (e.g., an expired password or a CAPTCHA), the OS **pauses** the run, sets status to `PAUSED`, and waits for manual resolution via `POST /workflows/resolve-action`. Once resolved, it resumes exactly where it stopped.

## 6. The Progress Dashboard (Observability)
While work is happening, the user sees a real-time progress bar on their dashboard.
- **Live Status**: "The Researcher is 20% done…" (poll `GET /workflows/runs/:runId/status` every 3–5 seconds)
- **Milestone Logs**: A list of completed tasks ("Drafted LinkedIn post", "Generated header image").
- **Final Assets**: When finished, all output — like S3 links to images or direct platform URLs — is showcased in the output panel (call `GET /workflows/runs/:runId/assets` once status is `COMPLETED`).

---

### **For Developers: The API Sequence for your Frontend**

Follow these steps **in order**:

1. **Draft** → `POST /workflows/draft`
   - Body: `{ tenantId, prompt }`
   - Save the response `draft` object; extract `feasibilityNotes.requiredInputs`.

2. **Provision Credentials** (if `requiredInputs` is non-empty) → `POST /vault/credentials`
   - Call once per missing credential.
   - Body: `{ tenantId, serviceName, credential }`
   - Repeat until all flagged platforms are covered.

3. **Commit / Save Workflow** → `POST /workflows/commit`
   - Body: `{ tenantId, draftName, reactFlowNodes, reactFlowEdges }`
   - Returns `{ workflowId, versionId }`. Replace `versionId` in all subsequent calls.

4. **Verify** → `POST /workflows/verify`
   - Body: `{ workflowVersionId }`
   - Only enable "Launch" button when `data.isValid === true`.

5. **Launch** → `POST /workflows/launch`
   - Body: `{ tenantId, workflowVersionId, mode?, inputs? }`
   - Returns `{ runId, externalTaskIdentifier }`.

6. **Monitor Status** → `GET /workflows/runs/:runId/status`
   - Poll every 3–5 seconds.
   - Stop polling when `status` is `COMPLETED`, `FAILED`, or `PAUSED`.

7. **Resolve (if PAUSED)** → `POST /workflows/resolve-action`
   - Body: `{ actionId, payload }`
   - After resolving, resume polling Step 6.

8. **Get Assets (when COMPLETED)** → `GET /workflows/runs/:runId/assets`
   - Display final output links to the user.

---

### **Run Status State Machine**

```
PENDING → RUNNING → COMPLETED
                 ↘ PAUSED → (resolve) → RUNNING
                 ↘ FAILED
```
