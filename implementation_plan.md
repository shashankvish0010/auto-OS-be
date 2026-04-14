# Implementation Plan: Full Preparation Gatekeeper

This plan implements a "Hard Lock" during the workflow saving process. If a user tries to save a workflow that requires credentials (like Slack, LinkedIn, or CapCut) but haven't provided them yet, the OS will reject the save and inform the user exactly what is missing.

## User Review Required

> [!IMPORTANT]
> This is a **Breaking Change** for the current "Save" flow. Instead of always returning `success: true`, the API will now return a `CREDENTIALS_REQUIRED` status if the user is unprepared. Your Frontend must be updated to handle this response and show the appropriate login modals.

## Proposed Changes

### Core Services

#### [MODIFY] [capability.routing.service.ts](file:///Users/shashankvishwakarma/aizen-os-be/src/services/capability.routing.service.ts)
- Enhance `resolveAgentCapabilities` to more accurately flag platform names (e.g., extracting "SLACK" from "slack_post").
- Add a helper to check if a specific credential exists in the **Vault**.

#### [MODIFY] [agent.generation.service.ts](file:///Users/shashankvishwakarma/aizen-os-be/src/services/agent.generation.service.ts)
- Add a `verifyFullReadiness(payload: ConfirmDraftPayload)` method.
- This method will scan all `reactFlowNodes` in the draft.
- For each node, it resolves capabilities and checks the `VaultCredential` table.
- Update `commitDraftToWorkflowVersion` to call this check before creating any database records.

### API Response Structure
The `commitDraftToWorkflowVersion` response will now look like this when rejected:
```json
{
  "success": false,
  "status": "CREDENTIALS_REQUIRED",
  "data": [
    { "agentName": "Post to Slack", "platform": "SLACK" },
    { "agentName": "Video Render", "platform": "CAPCUT" }
  ]
}
```

## Open Questions

- **Soft Save Option?** Do we want to allow a "Draft Save" that *doesn't* require credentials, and only enforce this check when they try to "Activate/Launch"? 
- **Platform Mapping**: Are there any platforms we expect to use that don't follow the `PLATFORM_ACTION` naming convention (e.g. `slack_post`)?

## Verification Plan

### Automated Tests
- I will create a test script in `/tmp/test_preflight.ts` that mocks a draft with a "SLACK" node and verifies the service rejects it if the Vault is empty.

### Manual Verification
- I will verify the logic by manually checking the console logs during a mock commit call.
