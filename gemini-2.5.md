shashankvishwakarma@Shashanks-MacBook-Air aizen-os-be % clear
shashankvishwakarma@Shashanks-MacBook-Air aizen-os-be % npm run dev

> aizen-os-be@1.0.0 dev
> ts-node-dev --respawn --transpile-only src/server.ts

[INFO] 16:33:12 ts-node-dev ver. 2.0.0 (using ts-node ver. 10.9.2, typescript ver. 6.0.2)
[dotenv@17.3.1] injecting env (0) from .env -- tip: 🔐 prevent committing .env to code: https://dotenvx.com/precommit
2026-04-09 16:33:14:3314 [info]: OS Kernel Active on Port: 8080 | Mode: development
2026-04-09 16:33:29:3329 [http]: GET /api/v1/vault/credentials/verify/46735ba0-00f4-4c23-80fa-6120bc154490 404 2.632 ms - 73
2026-04-09 16:33:32:3332 [http]: GET /api/v1/vault/credentials/verify/46735ba0-00f4-4c23-80fa-6120bc154490 404 1.181 ms - 73
2026-04-09 16:33:59:3359 [info]: Vault credential store requested for service 'HIGGSFIELD.AI'
{
  "tenantId": "e29b41d4-a716-4466-5544-000000000001"
}
2026-04-09 16:34:01:341 [info]: Vault stored credential for service HIGGSFIELD.AI
{
  "tenantId": "e29b41d4-a716-4466-5544-000000000001"
}
2026-04-09 16:34:01:341 [http]: POST /api/v1/vault/credentials 201 2003.183 ms - 148
2026-04-09 16:34:01:341 [info]: Credential verification requested for service 'HIGGSFIELD.AI'
{
  "tenantId": "e29b41d4-a716-4466-5544-000000000001"
}
2026-04-09 16:34:01:341 [http]: POST /api/v1/vault/credentials/verify 202 4.552 ms - 214
2026-04-09 16:34:01:341 [http]: GET /api/v1/vault/credentials/verify/658966c7-020f-4ef5-8965-dc33b61958f0 202 0.597 ms - 154
2026-04-09 16:34:02:342 [info]: Vault Decryption Triggered for service HIGGSFIELD.AI
{
  "tenantId": "e29b41d4-a716-4466-5544-000000000001"
}
2026-04-09 16:34:02:342 [info]: [SessionVerification] Starting verification for HIGGSFIELD.AI at https://higgsfield.ai
2026-04-09 16:34:02:342 [info]: [BrowserbaseFactory] Skipping persistent context for tenant e29b41d4-a716-4466-5544-000000000001 (skipPersistentContext=true).
2026-04-09 16:34:04:344 [info]: [BrowserbaseFactory] Session 4b43da9e-8342-4871-90fa-ec8adaf4b7b8 created for tenant e29b41d4-a716-4466-5544-000000000001 (context: undefined).
2026-04-09 16:34:04:344 [info]: [SessionVerification] keepAlive session 4b43da9e-8342-4871-90fa-ec8adaf4b7b8 created for HIGGSFIELD.AI
2026-04-09 16:34:04:344 [info]: [Stagehand:init] Using Browserbase credentials
2026-04-09 16:34:04:344 [info]: [Stagehand:init] Starting browserbase session
2026-04-09 16:34:10:3410 [info]: [Stagehand:init] Browserbase session resumed
2026-04-09 16:34:10:3410 [info]: [BrowserbaseFactory] Stagehand initialized for session 4b43da9e-8342-4871-90fa-ec8adaf4b7b8 (model: google/gemini-2.5-flash).
2026-04-09 16:34:10:3410 [info]: [SessionVerification] Live view: https://www.browserbase.com/sessions/4b43da9e-8342-4871-90fa-ec8adaf4b7b8
2026-04-09 16:34:46:3446 [http]: GET /api/v1/vault/credentials/verify/658966c7-020f-4ef5-8965-dc33b61958f0 202 1.109 ms - 154
2026-04-09 16:34:49:3449 [info]: [SessionVerification] DOM stabilized for HIGGSFIELD.AI.
2026-04-09 16:35:04:354 [info]: [Stagehand:extraction] Starting extraction using a11y snapshot
2026-04-09 16:35:07:357 [info]: [Stagehand:aisdk] response
2026-04-09 16:35:12:3512 [info]: [Stagehand:aisdk] response
2026-04-09 16:35:12:3512 [info]: [Stagehand:extraction] Extraction completed successfully
2026-04-09 16:35:12:3512 [info]: [SessionVerification] HIGGSFIELD.AI page discovery: {"pageType":"HAS_LOGIN_LINK","loginLinkText":"Login"}
2026-04-09 16:35:12:3512 [info]: [SessionVerification] Found login link "Login" on HIGGSFIELD.AI — navigating to login page...
2026-04-09 16:35:12:3512 [info]: [Stagehand:agent] Creating v3 agent instance
2026-04-09 16:35:12:3512 [info]: [Stagehand:agent] Warning: "gemini-2.5-flash" may not perform well in hybrid mode. See recommended models: https://docs.stagehand.dev/v3/basics/agent#hybrid-mode
2026-04-09 16:35:15:3515 [info]: [Stagehand:agent] Agent calling tool: screenshot
2026-04-09 16:35:27:3527 [info]: [Stagehand:agent] Agent calling tool: click
2026-04-09 16:35:46:3546 [info]: [Stagehand:agent] Agent calling tool: done
2026-04-09 16:35:53:3553 [info]: [Stagehand:agent] Task completed
2026-04-09 16:35:55:3555 [info]: [SessionVerification] Navigated to login page for HIGGSFIELD.AI
2026-04-09 16:35:55:3555 [info]: [Stagehand:agent] Creating v3 agent instance
2026-04-09 16:35:55:3555 [info]: [Stagehand:agent] Warning: "gemini-2.5-flash" may not perform well in hybrid mode. See recommended models: https://docs.stagehand.dev/v3/basics/agent#hybrid-mode
2026-04-09 16:35:56:3556 [info]: [Stagehand:agent] Agent calling tool: screenshot
2026-04-09 16:36:03:363 [info]: [Stagehand:agent] Agent calling tool: click
2026-04-09 16:36:13:3613 [info]: [Stagehand:agent] Agent calling tool: ariaTree
2026-04-09 16:36:21:3621 [info]: [Stagehand:agent] reasoning: 

2026-04-09 16:36:33:3633 [info]: [Stagehand:agent] Agent calling tool: click
2026-04-09 16:36:49:3649 [info]: [Stagehand:agent] Agent calling tool: done
2026-04-09 16:37:13:3713 [info]: [Stagehand:agent] Task completed
2026-04-09 16:37:23:3723 [info]: [Stagehand:extraction] Starting extraction using a11y snapshot
2026-04-09 16:37:36:3736 [info]: [Stagehand:aisdk] response
2026-04-09 16:37:38:3738 [info]: [Stagehand:aisdk] response
2026-04-09 16:37:38:3738 [info]: [Stagehand:extraction] Extraction completed successfully
2026-04-09 16:37:38:3738 [info]: [SessionVerification] Page state after login attempt: {"loginOutcome":"LOGIN_FAILED","pageDescription":"The page displays a community feed with various user-generated posts, along with navigation for different content types and options to log in or sign up."}
2026-04-09 16:37:40:3740 [info]: [BrowserbaseFactory] Session 4b43da9e-8342-4871-90fa-ec8adaf4b7b8 terminated.
