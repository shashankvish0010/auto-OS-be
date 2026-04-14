# Aizen OS: The Operating System for Agents (0 to Pro Architecture Guide)

Welcome to the internal architecture guide for **Aizen OS**. This document bridges the gap between high-level business vision and professional system operations. By the end of this guide, you will understand exactly how a single prompt is transformed into a secure, durable, and verified digital workforce.

---

## 1. High-Level System Architecture

Aizen OS is not a chatbot; it is a **Durable Execution Engine**. Unlike standard LLM interactions that are "one-shot" and ephemeral, Aizen OS treats Agent tasks as long-running, auditable business processes.

```mermaid
graph TD
    User([User Prompt]) --> Kernel[Aizen OS Kernel / Express API]
    Kernel --> Router[Capability Routing Service]
    Router --> |FEASIBLE| Blueprint[Visual Workflow Draft]
    Router --> |NOT FEASIBLE| Reject[Explicit Rejection]
    
    Blueprint --> UserReview[Human Sign-off]
    UserReview --> Verifier[Safety Inspector / Verification Service]
    
    Verifier --> |SECURE & VALID| Trigger[Trigger.dev Master Task]
    Verifier --> |INVALID| Block[Stop Execution]

    Trigger --> Vault[AES-256 Vault / Credentials]
    Trigger --> LangGraph[LangGraph Execution Nodes]
    
    LangGraph --> MCP[MCP Servers / Databases]
    LangGraph --> API[REST APIs]
    LangGraph --> Browser[Browser Fallback / Stagehand]
    
    LangGraph --> Output[State & Asset Registry]
    Output --> User
```

---

## 2. Core Functional Components

### A. The OS Kernel (Capability routing)
Located in `src/services/capability.routing.service.ts`, the Kernel is the dispatcher. 
- **The Philosophy**: FALLBACK STRATEGY (`MCP > REST_API > BROWSER`).
- **The Logic**: It scans the user's prompt, identifies required capabilities (e.g., `twitter_post`), and checks if it has an official tool (MCP/API) or needs to use the "Eyes & Hands" of the Browser.
- **Fail-Fast**: If a capability isn't fulfillable by any method, the system rejects it immediately to prevent LLM hallucinations.

### B. The Safety Inspector (Workflow Verification)
In `src/services/workflow.verification.service.ts`, we implement a "Compiler for Agents."
- **Deterministic Soundness**: It verifies that the output schema of Step A matches the input schema of Step B. 
- **Hash Locking**: Once verified, it generates a `langgraphHash`. If someone tries to change the agent's logic mid-run, the system detects the hash mismatch and halts.
- **Mathematical Bound**: It ensures all necessary Zod constraints are met before a single CPU cycle is spent on execution.

### C. The Vault (Military-Grade Security)
- **Encryption**: All user credentials for third-party platforms are stored as AES-256 encrypted blobs.
- **Just-in-Time Decryption**: Raw credentials exist in memory *only* during the specific execution window of a tool. They are never logged, never sent to the LLM prompt, and never stored in plain text.

### D. The Execution Backbone (Trigger.dev)
Trigger.dev is the "Logistics Manager." It provides **Durable Wait States**.
- **The Problem**: Agents often have to wait (e.g., waiting for a video to render or a human to reply). Standard servers timeout after 30 seconds.
- **The Solution**: Trigger.dev allows the VM to "go to sleep" durably without losing state. It resumes exactly where it left off, whether that's 5 minutes or 5 days later.
- **HITL (Human-in-the-Loop)**: If a credential expires, the task pauses, waits for the user to update it, and resumes.

---

## 3. The Execution Lifecycle: From Prompt to Product

| Phase | What Happens | Key File / Service |
| :--- | :--- | :--- |
| **Ingestion** | Simple English goal parsed into technical steps. | `src/controllers/verification.controller.ts` |
| **Routing** | Tools are bound to each step based on tenant permissions. | `src/services/capability.routing.service.ts` |
| **Drafting** | A visual "Blueprint" is saved and shown to the user. | `src/models/prisma.schema` |
| **Verification** | Schemas are checked for type-safety and connectivity. | `src/services/workflow.verification.service.ts` |
| **Enqueuing** | Task is scheduled natively in the background. | `src/services/execution.launch.service.ts` |
| **Execution** | LangGraph workers execute tools (MCP, API, Browser). | `src/trigger/tasks.ts` |
| **Registry** | Final assets (PDFs, Videos, URLs) are saved to the registry. | `prisma.asset` |

---

## 4. Pro Operations: How to Maintain and Debug

### Monitoring Health
- **Trigger.dev Dashboard**: Use this to see live execution runs, retry counts, and where an agent is currently "sleeping."
- **Audit Logs**: Every tool call is logged with its input/output in the `ExecutionLog` table. This is your "Black Box" recorder for debugging "why did the agent do that?"

### Scaling
- **Multi-Tenancy**: The database is designed with `tenantId` on every core table. This ensures complete data isolation.
- **Stateless Kernel**: The API layer is stateless. You can run 100 instances of the Aizen OS backend; the long-running persistence is handled by Trigger.dev and Postgres.

### Handling Failures
- **Deterministic Failures**: If the Verifier says "Invalid," it's a configuration error (e.g., missing tool). Fix the Agent's tool binding.
- **Runtime Failures**: If a task fails in Trigger.dev, check the logs for:
    1. **Credential Error**: The user needs to re-authenticate.
    2. **Tool Timeout**: The target API was down. Trigger.dev will auto-retry based on our exponential backoff policy.
    3. **LLM Hallucination**: The output didn't stay within the schema. This usually requires refining the Agent's `role` or `prompt`.

---

## 5. Summary Mental Model

Think of Aizen OS as a **Modern Smart Factory**:
1. **The Order Desk (Kernel)** takes the order.
2. **The Blueprint (Planning)** draws the plan.
3. **The Inspector (Verification)** checks the plan.
4. **The Assembly Line (Trigger.dev)** runs the conveyor belt.
5. **The Secret Safe (Vault)** provides the keys only when a worker needs to open a door.
6. **The Shipping Dock (Registry)** delivers the finished good.

You are now equipped to operate, debug, and scale the Aizen OS backend. If you see a "Pause" in the dashboard, don't worry—the OS is just waiting for the next piece of the puzzle.
