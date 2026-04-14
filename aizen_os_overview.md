# Aizen OS: How It Works
### A Plain-English Guide for Founders, Prospects & Partners

---

## The Big Picture

Imagine you're a business owner. You have a task: *"Every Monday morning, check our top three competitors' websites, write a summary of their new features, and send a Slack message to the team."*

Normally you'd either do this manually, hire someone to do it, or pay for a dozen different tools that don't talk to each other.

**Aizen OS replaces that entire chain with one AI-powered coworker.**

You type your task in plain English. Aizen builds a team of specialized digital workers, assigns them the right tools, verifies the plan makes sense, then executes it automatically — and reports back with results.

---

## The Factory Analogy

Think of Aizen OS as a **Smart Factory**, not a chatbot.

| Factory Component | Aizen Equivalent | What It Does |
|---|---|---|
| Factory Manager | **Aizen OS Kernel** | Reads your order and decides how to fulfill it |
| Blueprint Desk | **WorkflowAnalysisService** | Draws the step-by-step plan |
| Safety Inspector | **Verification Engine** | Checks the plan makes sense before anything starts |
| Assembly Line | **LangGraph Execution** | Workers (Agents) completing tasks in sequence |
| Logistics Manager | **Trigger.dev** | Ensures no job is lost, even if the internet blips |
| Secure Key Cabinet | **Vault** | Holds passwords safely, only gives them to workers who need them |
| Output Dock | **Asset Registry** | Stores and delivers the finished product |

---

## Step-by-Step: How a Task Becomes a Completed Job

### Step 1: You Give a Plain English Instruction
You type something like:
> *"Research what my competitor launched last week and post a summary to our Slack channel."*

That's it. No technical configuration. No special syntax.

---

### Step 2: The AI Architect Reads Your Request

Behind the scenes, Aizen's **Planning Engine** reads your sentence and breaks it down into specific digital workers:

- **Worker 1 — The Researcher**: Searches the web and reads the competitor's blog.
- **Worker 2 — The Writer**: Takes those notes and drafts the Slack message.
- **Worker 3 — The Messenger**: Posts the final message to your Slack channel.

It also identifies what "tools" each worker needs:
- The Researcher needs web search access.
- The Messenger needs your Slack login credentials.

**You see this as a visual workflow diagram** — boxes and arrows showing who does what, in what order.

---

### Step 3: The Safety Inspector Runs a Check

Before anything starts, a "Safety Inspector" asks three critical questions:

1.  **Do we have permission to use all the tools this plan requires?**
2.  **Does each worker's output match what the next worker needs as input?**
3.  **Is there anything in this plan that's logically impossible?**

If the answer to any of these is "No," the system **stops immediately** and tells you exactly what's missing — *before* wasting any time or money.

> **Example**: If you don't have Slack credentials saved yet, the system tells you:
> *"This plan requires your Slack account. Please provide your login credentials to continue."*
> 
> The entire plan pauses. Nothing breaks. You submit the credentials, and the plan resumes exactly where it left off.

---

### Step 4: You Approve the Plan

You review the visual diagram and click **"Confirm."**

At this point, the plan is **locked and saved** as a permanent record. Think of it like signing a blueprint before construction starts. The exact version of the plan — including which tools each worker uses — is saved forever. If you ever run this task again next week, it runs the exact same way unless you change it.

---

### Step 5: The Workers Execute the Plan

Aizen's execution engine starts running the plan step-by-step.

- The **Researcher** searches the web and pulls competitor information.
- That information is automatically handed off to the **Writer**.
- The Writer drafts the Slack message.
- The **Messenger** logs into Slack (using your securely stored credentials) and posts the message.

**Important**: Each step runs in the background. If Step 1 takes 5 minutes, Aizen waits efficiently. It doesn't waste computing resources. When Step 1 completes, Step 2 begins automatically.

---

### Step 6: You See Results Live

On your dashboard, you see:
- **A live progress bar**: "Step 2 of 3 — Writer is drafting the Slack message..."
- **A list of completed steps**: Checkmarks as each worker finishes.
- **The final output**: The Slack message that was sent, a link to the post, and a delivery confirmation.

---

## The Security Model: How We Keep Your Accounts Safe

This is one of the most important things to understand.

**The AI never sees your passwords.**

When you save your Slack or LinkedIn credentials, they are immediately **encrypted** using military-grade encryption (AES-256, the same standard used by banks). The encrypted password is stored in what we call a **Vault**.

When an agent needs to log into Slack, here's what happens:

1.  The agent makes a request to the Vault: *"I need the Slack credentials for this account."*
2.  The Vault verifies the agent is allowed to use them (based on the permissions set during planning).
3.  The Vault decrypts the credentials in a secure, isolated environment.
4.  The agent uses them to log in.
5.  The raw password is immediately discarded. It is never stored in memory, never logged, and never visible to the AI model.

**The AI only knows it should "post to Slack." It never knows the password.**

---

## The Tool Hierarchy: How Agents Access the World

When an agent needs to interact with an external platform, Aizen follows a strict priority order:

```
Level 1: MCP (Model Context Protocol)
         → Direct, structured data connection (fastest, most reliable)
         → Example: connecting directly to your database or GitHub account

Level 2: REST API
         → Standard API connection using your API key
         → Example: posting to Twitter via their official API

Level 3: Browser Fallback
         → Aizen visually "clicks and types" like a human would
         → Example: logging into a website that has no API
         → This is always the last resort

Level 4: REJECTED
         → If none of the above are possible, Aizen refuses the task
         → It will never guess, hallucinate, or attempt impossible actions
```

This hierarchy means Aizen always chooses the **most reliable, fastest method first**, and never attempts something it isn't equipped to do.

---

## What Makes This Different From a Regular AI Chatbot?

Here's the honest comparison:

| Feature | Standard AI Chatbot | Aizen OS |
|---|---|---|
| **Input** | Single question → Single answer | Complex multi-step task → Full execution |
| **Memory** | Forgets everything between sessions | Saves every workflow version permanently |
| **Tool Access** | Can call a few preset tools | Dynamically routes across MCP, APIs, and Browser |
| **Security** | Passwords often in the prompt | Military-grade encrypted Vault, AI never sees credentials |
| **Reliability** | Stops if it hits an error | Pauses, asks for help, resumes when resolved |
| **Trust** | You hope it did the right thing | Every step is logged, tracked, and auditable |
| **Continuous Tasks** | One-shot only | Can run 24/7 autonomously on a schedule |

---

## The Agent: What It Is and How It's Built

An **Agent** in Aizen is a specialized digital worker defined by four things:

1.  **A Role** (its "job description"): e.g., *"You are a market research analyst. Your job is to read competitor news and extract key product updates."*
2.  **A Strict Input**: Exactly what information it receives to start its job.
3.  **A Strict Output**: Exactly what it must produce when it finishes.
4.  **Permitted Tools**: An explicit list of what it is allowed to touch. A "Researcher" cannot post to Twitter. A "Messenger" cannot access your database. This is enforced at a technical level, not just a prompt level.

Agents are chained together into a **Workflow**, where the output of one becomes the input of the next.

---

## The Two Modes of Operation

### 1. Single Run (On-Demand)
> *"Run this task now, once."*

Great for: Reports, one-off research, content drafting, data analysis.

### 2. Autonomous 24/7 Mode
> *"Run this task every day at 9 AM."*

Great for: Daily monitoring, competitor tracking, automated reporting, social media management.

In 24/7 mode, Aizen's agents never sleep. They execute on schedule, and if they hit a problem (like an expired password), they pause, notify you, and wait for your input — without losing their place.

---

## Common Questions from Prospects

### "Is my data safe?"
Yes. All credentials are AES-256 encrypted before being stored. No plain-text passwords leave our system. Every decryption event is audit-logged. The AI models never receive credential data in their prompts.

### "What if the task is too complex?"
If the planning engine determines a task is impossible with the currently available tools, it tells you immediately during the blueprint phase — *before* any execution starts. It will never pass an impossible plan to the workers.

### "What if something goes wrong halfway through?"
The system never silently fails. Each step is tracked individually. If a step fails:
- The run is paused.
- The failure reason is logged and visible on your dashboard.
- If it needs human input (e.g., a password changed), it creates an "Action Required" notification.
- Once resolved, it resumes from the exact step it paused at — not from the beginning.

### "Can I use my own AI model?"
Yes. The system is model-agnostic. We can plug in OpenAI's gpt-5.2, MiniMax, Anthropic's Claude, or any custom model. The orchestration layer (the factory) doesn't change — only the "brain" inside each worker changes.

### "How do we connect our existing software?"
We support three connection methods:
- **MCP Server**: For deep, structured integrations (databases, code repositories).
- **REST API**: For any platform with a standard API (most modern SaaS tools).
- **Browser Automation**: For legacy platforms with no API at all.

### "Can multiple teams use this?"
Yes. The system is built with strict **multi-tenancy** from the ground up. Each organization (tenant) has completely isolated data, isolated credentials, and isolated workflows. One tenant cannot see or access another tenant's data at any level.

### "How do we know what the agents did?"
Every execution run produces a complete audit trail:
- Timestamp of every step.
- Which agent ran it.
- What inputs it received.
- What outputs it produced.
- What tools it used.
- All generated assets (files, links, posts) stored and accessible from your dashboard.

---

## Summary: The One-Liner

> **Aizen OS transforms a plain-English business objective into a team of verified, secure, and durable AI workers that execute the task end-to-end — and reports back with results.**

It is not a chatbot. It is not a prompt wrapper. It is a full execution operating system for AI agents, built for enterprises that need reliability, traceability, and control.
