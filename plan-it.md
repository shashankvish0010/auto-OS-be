

Great, I can see your full codebase now. Let me check the Stagehand docs to give you accurate recommendations.Now I have a clear picture. Here's my analysis of your code and what's going wrong:

**Key issues in your code:**

1. **Your `ACT` case creates the agent with `mode: "dom"` first** — this is exactly why there's no cursor movement and clicks fail on modal popups. DOM mode uses aria tree/programmatic clicks which many SPAs ignore.

2. **You're creating a NEW agent instance per step** — every `ACT` step calls `stagehand.agent()` fresh. This means the agent has zero memory of what happened before. It doesn't know a modal just opened.

3. **Your planner decomposes into atomic steps, but login is inherently multi-step and context-dependent** — clicking Login → modal appears → click "Continue with Email" → fill form. Your planner can't predict the modal behavior upfront.

**What I'd recommend based on the docs:**

For your OS that handles N websites, **skip the planner decomposition for login flows entirely**. Instead, use a **single hybrid agent** with one high-level instruction and let it figure out the steps:

```typescript
// In your ACT case, go straight to hybrid:
case 'ACT': {
  const agent = stagehand.agent({
    mode: "hybrid",  // Both coordinate-based + DOM tools
    model: aiProvider.modelName,
    systemPrompt: BROWSER_AUDITOR_SYSTEM_PROMPT,
  });

  const result = await agent.execute({
    instruction: step.instruction,
    variables: stepVariables,
    maxSteps: 15,
    highlightCursor: true,  // Now you'll SEE the cursor
  });

  stepResult = result;
  break;
}
```

**Why this fixes your problems:**
- **Hybrid mode** uses real coordinate-based clicks (cursor moves visually) AND falls back to DOM tools — so modal popups, hover-dependent buttons all work
- The agent **takes screenshots after each action automatically** and decides next steps based on what it sees — exactly the "click → wait → screenshot → decide" flow you described wanting
- `variables` keeps credentials secure, never sent to the LLM

**For login specifically**, consider collapsing your planner's multi-step login into a single agent call like: *"Log into the website using my credentials"* with `maxSteps: 20`. The hybrid agent will handle the Login button → modal → email form → submit flow autonomously.

```suggestions
(Agent modes & variables)[/v3/basics/agent]
(Act reference)[/v3/basics/act]
```



Let me check the docs to confirm the API signatures are correct.Good — the docs confirm there's **no `executionModel` parameter** in the agent API. Let me verify one more thing:Now I have the full picture. Here's the answer:

These are **only improvements, not breaking changes**. Your existing code will keep working — you're just making it better. Here's what's safe to change:

**1. Switch DOM → Hybrid (improvement only)**
Your current code already has the hybrid fallback. Just make hybrid the **primary** — it's a superset of DOM mode (has all DOM tools PLUS coordinate-based tools). No API changes needed.

**2. Remove `executionModel`** — this parameter doesn't exist in the Stagehand v3 API. Your code currently passes it but it's being silently ignored. Removing it is a cleanup, not a breaking change.

**3. Your `experimental: true` is already set** in `createStagehand()` — so hybrid mode will work immediately.

**4. `variables` and `highlightCursor`** — these are additive parameters on `agent.execute()`. Adding them doesn't change existing behavior.

**The only real change is:**
```typescript
// Before (your current code):
const domAgent = stagehand.agent({
    mode: "dom",
    model: aiProvider.modelName,
    executionModel: aiProvider.modelName,  // ← not a real param, remove
});

// After:
const agent = stagehand.agent({
    mode: "hybrid",
    model: aiProvider.modelName,
    systemPrompt: BROWSER_AUDITOR_SYSTEM_PROMPT,
});

await agent.execute({
    instruction: step.instruction,
    variables: stepVariables,
    maxSteps: 15,
    highlightCursor: true,
});
```

Everything else in your `BrowserbaseFactory`, `BrowserRuntimeService`, and `StagehandToolService` stays exactly the same. Zero breaking changes.

```suggestions
(Agent modes reference)[/v3/references/agent]
(Agent overview)[/v3/basics/agent]
```