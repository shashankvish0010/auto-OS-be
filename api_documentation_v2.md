# Aizen OS: Technical API Reference (v2.0)
### High-Performance Multi-Tenant Agent Orchestration

This document defines the professional API surface for Aizen OS. It is designed for senior frontend engineers building the Agent Dashboard. All endpoints adhere to standard RESTful principles and return consistent JSON envelopes.

**Base URL**: `https://api.aizen.os/api/v1`

> [!NOTE]
> All timestamps are returned in ISO-8601 UTC format.
> Authentication is handled via the `x-tenant-api-key` header for server-to-server requests.

---

## 0. Health Check

### Server Status
**`GET /health`**
Returns the operational status of the API server.

**Response (200 OK):**
```json
{
  "success": true,
  "status": "OK"
}
```

---

## 1. The Core Execution Pipeline

The lifecycle of an Agent Task follows a strict sequence to ensure **"Full Preparation"** before any browser resources are consumed. This sequence **must** be followed in order.

```
POST /workflows/draft
        ↓
POST /workflows/commit   (Creates DB record and returns workflowVersionId)
        ↓
POST /vault/credentials  (if requiredInputs were returned)
        ↓
POST /workflows/verify
        ↓
POST /workflows/launch
        ↓
GET  /workflows/runs/:runId/status  (poll)
        ↓
POST /workflows/resolve-action  (if PAUSED)
        ↓
GET  /workflows/runs/:runId/assets  (when COMPLETED)
```

---

### Step 1: LLM Drafting
**`POST /workflows/draft`**
Translates a plain-English objective into a structural ReactFlow-compatible graph. **Does not save to database.**

**Request Body:**

| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `tenantId` | UUID | Yes | Isolation context for the organization. |
| `prompt` | String (min 10 chars) | Yes | The user's business objective (e.g., "Research competitor ads"). |

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Draft successfully generated.",
  "draft": {
    "status": "DRAFTED",
    "nodes": [
      {
        "id": "n1",
        "type": "agentNode",
        "position": { "x": 0, "y": 0 },
        "data": {
          "name": "Ad Researcher",
          "role": "You are a research agent responsible for finding competitor ads.",
          "tools": ["browser_navigate", "web_search"]
        }
      }
    ],
    "edges": [
      {
        "id": "edge-n1-n2",
        "source": "n1",
        "target": "n2",
        "label": "On success"
      }
    ],
    "feasibilityNotes": {
      "isPossible": true,
      "warnings": [],
      "requiredInputs": [
        { "agentName": "Ad Researcher", "type": "CREDENTIALS", "platform": "WINNING_HUNTER" }
      ]
    }
  }
}
```

---

### Step 2: Atomic Commitment (Persistence)
**`POST /workflows/commit`**
Converts the ReactFlow draft into a permanent, versioned record in the database. Returns the `workflowVersionId` required for all subsequent steps.

**Request Body:**

| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `tenantId` | UUID | Yes | Organization ID. |
| `draftName` | String | Yes | Name for the workflow (e.g. "Competitor Research v1"). |
| `reactFlowNodes` | Array | Yes | The `nodes` array returned from the draft. |
| `reactFlowEdges` | Array | Yes | The `edges` array returned from the draft. |

**Response (201 Created):**
```json
{
  "success": true,
  "message": "Workflow committed to database successfully.",
  "data": {
    "workflowId": "workflow-uuid",
    "versionId": "workflow-version-uuid"
  }
}
```

---

### Step 3: Credential Provisioning (Pre-flight Gatekeeper)
**`POST /vault/credentials`**
Securely stores a platform credential for the tenant. Must be called for every entry returned in `feasibilityNotes.requiredInputs` before verifying or launching.

**Request Body:**

| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `tenantId` | UUID | Yes | Organization ID. |
| `serviceName` | String | Yes | Normalized platform name (e.g., `"WINNING_HUNTER"`, `"CAPCUT"`, `"SLACK"`). Must match the `platform` value from `requiredInputs`. |
| `credential` | String | Yes | Plaintext value — will be AES-256-GCM encrypted on arrival. |

**Response (201 Created):**
```json
{
  "success": true,
  "message": "Credential stored securely in Vault.",
  "data": {
    "id": "credential-uuid",
    "serviceName": "WINNING_HUNTER"
  }
}
```

---

### Step 4: Verification & Hashing
**`POST /workflows/verify`**
Compiles the saved workflow version into a deterministic LangGraph, validates all node connections, and generates a safety hash. Updates the workflow version status to `VERIFIED` on success.

**Request Body:**

| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `workflowVersionId` | UUID | Yes | The ID of the saved workflow version to verify. |

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Workflow successfully verified mathematically mapping Zod constraints.",
  "data": {
    "isValid": true,
    "langgraphHash": "sha256:a3f1c9...",
    "compilationErrors": []
  }
}
```

**Response (400 Bad Request):** Returned if the graph has unreachable nodes or schema mismatches.
```json
{
  "success": false,
  "message": "Workflow failed deterministic verification compilation.",
  "errors": ["Agent 'Copywriter' has no valid version pinned."]
}
```

---

### Step 5: Durable Launch
**`POST /workflows/launch`**
Triggers background execution via Trigger.dev. Creates a `WorkflowRun` record and enqueues the task.

**Request Body:**

| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `tenantId` | UUID | Yes | The tenant executing the workflow. |
| `workflowVersionId` | UUID | Yes | The `VERIFIED` workflow version to run. |
| `mode` | Enum | No | `"SINGLE_RUN"` (default) or `"AUTONOMOUS_24_7"`. |
| `inputs` | Object | No | Key-value map of runtime input overrides. Default: `{}`. |

**Response (202 Accepted):**
```json
{
  "success": true,
  "message": "Workflow enqueued natively inside Trigger.dev mapped as SINGLE_RUN",
  "data": {
    "runId": "run-uuid",
    "externalTaskIdentifier": "tr_execution_id"
  }
}
```

> [!WARNING]
> `AUTONOMOUS_24_7` mode is architecturally planned via Temporal but **not yet implemented**. Passing this mode will return a `500` error.

---

### Alternative Launch (Legacy / Direct Orchestration)
**`POST /orchestrate/run`**
An alternative execution path that creates a dummy workflow if none exists and immediately enqueues it. Intended for quick testing and direct orchestration without a full draft → verify lifecycle.

**Request Body:**

| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `tenantId` | UUID | Yes | The tenant executing the task. |
| `requestPrompt` | String (min 10 chars) | Yes | Plain-English task description. Note: parameter is `requestPrompt`, not `prompt`. |
| `parameters` | Object | No | Optional additional runtime parameters. |

**Response (202 Accepted):**
```json
{
  "success": true,
  "message": "Workflow Enqueued Durably with Trigger.dev",
  "runId": "run-uuid",
  "triggerRunId": "tr_execution_id"
}
```

---

## 2. Runtime Observability & HITL

### Run Status Polling
**`GET /workflows/runs/:runId/status`**
Poll this endpoint to track real-time execution progress. Recommended polling interval: **3–5 seconds**.

| URL Param | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `runId` | UUID | Yes | The `runId` returned from the launch response. |

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "status": "RUNNING",
    "currentStep": 3,
    "totalSteps": 10,
    "activeAgent": "Creative Prompter",
    "lastOutput": "Generated image for ad scene 1.",
    "isActionRequired": false
  }
}
```

> Poll until `status` is one of the terminal states: `COMPLETED`, `FAILED`, `PAUSED`.
> If `status` is `PAUSED` (i.e., `isActionRequired: true`), call `POST /workflows/resolve-action`.

---

### Fetch Run Assets
**`GET /workflows/runs/:runId/assets`**
Call once the run status is `COMPLETED` to retrieve all output artifacts.

| URL Param | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `runId` | UUID | Yes | The completed run ID. |

**Response (200 OK):**
```json
{
  "success": true,
  "assets": {
    "videoUrl": "https://s3.amazonaws.com/...",
    "imageUrl": "https://s3.amazonaws.com/...",
    "platformPostUrl": "https://www.instagram.com/p/..."
  }
}
```

---

### Human-in-the-Loop (HITL) Resolution
**`POST /workflows/resolve-action`**
Resumes a `PAUSED` workflow by injecting missing runtime data (e.g., OTP codes, 2FA tokens, manual approvals).

**Request Body:**

| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `actionId` | UUID | Yes | The pending action ticket ID — read from the `PAUSED` status response. |
| `payload` | Object | Yes | Runtime data to unblock execution. e.g. `{ "otp": "998877" }` or `{ "email": "user@test.com", "password": "abc123" }`. |

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Human Action Resolved. OS Kernel resuming workflow execution.",
  "data": { ... }
}
```

---

## 3. Data Dictionary: Status Codes

### Workflow Run Statuses (`/runs/:runId/status`)

| Code | Meaning | UI Action Required |
| :--- | :--- | :--- |
| `PENDING` | Run record created; task enqueued but not yet picked up by executor. | Show loading spinner. |
| `RUNNING` | Agents are actively executing steps. | Show real-time progress bar — poll every 3–5s. |
| `PAUSED` | Agent is waiting for Human input (HITL). | Show "Action Required" modal; call `POST /workflows/resolve-action`. |
| `COMPLETED` | Execution finished successfully. | Show "View Final Assets" button; call `GET /runs/:runId/assets`. |
| `FAILED` | Execution terminated due to an unrecoverable error. | Show error state with details; offer retry option. |

### Workflow Draft Statuses (`/workflows/draft`)

| Code | Meaning | UI Action Required |
| :--- | :--- | :--- |
| `DRAFTED` | AI has planned the task successfully. | Show the visual ReactFlow graph to the user. |
| `REJECTED_OS_LIMITS` | Prompt cannot be logically executed given registered OS capabilities. | Show error modal with `feasibilityNotes.warnings`. |

### Workflow Version Statuses

| Code | Meaning | UI Action Required |
| :--- | :--- | :--- |
| `DRAFT` | Initial version state before verification. | Show "Verify" button. |
| `VERIFIED` | Logic is sound and deterministically hashed. | Enable the "Launch" button. |
| `PUBLISHED` | Workflow is active. | Read-only. |

### Credential / Vault Statuses

| Code | Meaning | UI Action Required |
| :--- | :--- | :--- |
| `CREDENTIALS_REQUIRED` | Planning done, but required platform credentials are missing from Vault. | Show "Connect Platform" / "Add Credential" modal. |

---

## 4. Error Handling

All error responses follow a consistent envelope:

```json
{
  "success": false,
  "message": "Human-readable error description.",
  "errors": ["Optional array of field-level validation errors"]
}
```

### Common HTTP Status Codes

| Code | When |
| :--- | :--- |
| `400 Bad Request` | Zod validation failure — missing or malformed body params. |
| `403 Forbidden` | Invalid `tenantId` — tenant not found. |
| `404 Not Found` | Resource (run, workflow, version) not found. |
| `422 Unprocessable Entity` | Valid request but OS cannot fulfill it (`REJECTED_OS_LIMITS`). |
| `202 Accepted` | Async task successfully enqueued (launch endpoints). |
| `500 Internal Server Error` | Unhandled server-side exception. |
