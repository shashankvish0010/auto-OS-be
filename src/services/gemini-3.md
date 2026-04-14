y
2026-04-09 16:37:38:3738 [info]: [SessionVerification] Page state after login attempt: {"loginOutcome":"LOGIN_FAILED","pageDescription":"The page displays a community feed with various user-generated posts, along with navigation for different content types and options to log in or sign up."}
2026-04-09 16:37:40:3740 [info]: [BrowserbaseFactory] Session 4b43da9e-8342-4871-90fa-ec8adaf4b7b8 terminated.
[INFO] 16:38:25 Restarting: /Users/shashankvishwakarma/aizen-os-be/src/configs/ai.provider.ts has been modified
2026-04-09 16:38:25:3825 [info]: SIGTERM received. Starting graceful shutdown...
2026-04-09 16:38:25:3825 [info]: HTTP server closed.
[dotenv@17.3.1] injecting env (0) from .env -- tip: ⚙️  specify custom .env file path with { path: '/custom/path/.env' }
^C
shashankvishwakarma@Shashanks-MacBook-Air aizen-os-be % clear
shashankvishwakarma@Shashanks-MacBook-Air aizen-os-be % npm run dev

> aizen-os-be@1.0.0 dev
> ts-node-dev --respawn --transpile-only src/server.ts

[INFO] 16:38:29 ts-node-dev ver. 2.0.0 (using ts-node ver. 10.9.2, typescript ver. 6.0.2)
[dotenv@17.3.1] injecting env (0) from .env -- tip: ⚙️  write to custom object with { processEnv: myObject }
2026-04-09 16:38:31:3831 [info]: OS Kernel Active on Port: 8080 | Mode: development
2026-04-09 16:38:36:3836 [http]: GET /api/v1/vault/credentials/verify/658966c7-020f-4ef5-8965-dc33b61958f0 404 2.419 ms - 73
2026-04-09 16:38:37:3837 [http]: GET /api/v1/vault/credentials/verify/658966c7-020f-4ef5-8965-dc33b61958f0 404 1.263 ms - 73
2026-04-09 16:38:57:3857 [info]: Vault credential store requested for service 'HIGGSFIELD.AI'
{
  "tenantId": "e29b41d4-a716-4466-5544-000000000001"
}
2026-04-09 16:38:59:3859 [info]: Vault stored credential for service HIGGSFIELD.AI
{
  "tenantId": "e29b41d4-a716-4466-5544-000000000001"
}
2026-04-09 16:38:59:3859 [http]: POST /api/v1/vault/credentials 201 1983.602 ms - 148
2026-04-09 16:38:59:3859 [info]: Credential verification requested for service 'HIGGSFIELD.AI'
{
  "tenantId": "e29b41d4-a716-4466-5544-000000000001"
}
2026-04-09 16:38:59:3859 [http]: POST /api/v1/vault/credentials/verify 202 4.844 ms - 214
2026-04-09 16:38:59:3859 [http]: GET /api/v1/vault/credentials/verify/336477d1-de81-491e-8f19-680d83734f29 202 0.361 ms - 154
2026-04-09 16:38:59:3859 [info]: Vault Decryption Triggered for service HIGGSFIELD.AI
{
  "tenantId": "e29b41d4-a716-4466-5544-000000000001"
}
2026-04-09 16:38:59:3859 [info]: [SessionVerification] Starting verification for HIGGSFIELD.AI at https://higgsfield.ai
2026-04-09 16:38:59:3859 [info]: [BrowserbaseFactory] Skipping persistent context for tenant e29b41d4-a716-4466-5544-000000000001 (skipPersistentContext=true).
2026-04-09 16:39:01:391 [info]: [BrowserbaseFactory] Session 6b022a9f-dd96-4d70-bab1-2d414fdd7777 created for tenant e29b41d4-a716-4466-5544-000000000001 (context: undefined).
2026-04-09 16:39:01:391 [info]: [SessionVerification] keepAlive session 6b022a9f-dd96-4d70-bab1-2d414fdd7777 created for HIGGSFIELD.AI
2026-04-09 16:39:01:391 [info]: [Stagehand:init] Using Browserbase credentials
2026-04-09 16:39:01:391 [info]: [Stagehand:init] Starting browserbase session
2026-04-09 16:39:08:398 [info]: [Stagehand:init] Browserbase session resumed
2026-04-09 16:39:08:398 [info]: [BrowserbaseFactory] Stagehand initialized for session 6b022a9f-dd96-4d70-bab1-2d414fdd7777 (model: google/gemini-3-flash-preview).
2026-04-09 16:39:08:398 [info]: [SessionVerification] Live view: https://www.browserbase.com/sessions/6b022a9f-dd96-4d70-bab1-2d414fdd7777
2026-04-09 16:39:59:3959 [info]: [SessionVerification] DOM stabilized for HIGGSFIELD.AI.
2026-04-09 16:40:14:4014 [info]: [Stagehand:extraction] Starting extraction using a11y snapshot
2026-04-09 16:40:22:4022 [info]: [Stagehand:aisdk] response
2026-04-09 16:40:44:4044 [info]: [Stagehand:aisdk] response
2026-04-09 16:40:44:4044 [info]: [Stagehand:extraction] Extraction completed successfully
2026-04-09 16:40:44:4044 [info]: [SessionVerification] HIGGSFIELD.AI page discovery: {"pageType":"HAS_LOGIN_LINK","loginLinkText":"Login"}
2026-04-09 16:40:44:4044 [info]: [SessionVerification] Found login link "Login" on HIGGSFIELD.AI — navigating to login page...
2026-04-09 16:40:44:4044 [info]: [Stagehand:agent] Creating v3 agent instance
2026-04-09 16:41:17:4117 [info]: [Stagehand:agent] Agent calling tool: goto
2026-04-09 16:42:07:427 [info]: [Stagehand:agent] Agent calling tool: screenshot
2026-04-09 16:42:07:427 [info]: [Stagehand:agent] Agent calling tool: ariaTree
2026-04-09 16:42:43:4243 [info]: [Stagehand:agent] Agent calling tool: click
2026-04-09 16:43:02:432 [info]: [Stagehand:agent] Agent calling tool: screenshot
2026-04-09 16:43:02:432 [info]: [Stagehand:agent] Agent calling tool: ariaTree
2026-04-09 16:45:01:451 [info]: [Stagehand:agent] Agent calling tool: click
2026-04-09 16:45:46:4546 [info]: [Stagehand:agent] Agent calling tool: ariaTree
2026-04-09 16:46:19:4619 [info]: [Stagehand:agent] Agent calling tool: act
2026-04-09 16:46:40:4640 [info]: [Stagehand:aisdk] response
2026-04-09 16:46:48:4648 [info]: [Stagehand:agent] Agent calling tool: wait
2026-04-09 16:47:20:4720 [info]: [Stagehand:agent] Agent calling tool: ariaTree
2026-04-09 16:47:36:4736 [info]: [Stagehand:agent] Agent calling tool: click
2026-04-09 16:47:42:4742 [info]: [Stagehand:agent] Agent calling tool: done
2026-04-09 16:49:34:4934 [info]: [Stagehand:agent] Task completed
2026-04-09 16:49:36:4936 [info]: [SessionVerification] Navigated to login page for HIGGSFIELD.AI
2026-04-09 16:49:36:4936 [info]: [Stagehand:agent] Creating v3 agent instance
2026-04-09 16:49:57:4957 [info]: [Stagehand:agent] Agent calling tool: screenshot
2026-04-09 16:49:57:4957 [info]: [Stagehand:agent] Agent calling tool: ariaTree
2026-04-09 16:50:46:5046 [info]: [Stagehand:agent] Error executing agent task: Failed after 3 attempts. Last error: This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.
2026-04-09 16:50:57:5057 [info]: [Stagehand:extraction] Starting extraction using a11y snapshot
2026-04-09 16:51:21:5121 [info]: [Stagehand:aisdk] response
2026-04-09 16:52:08:528 [info]: [BrowserbaseFactory] Session 6b022a9f-dd96-4d70-bab1-2d414fdd7777 terminated.
2026-04-09 16:52:08:528 [error]: [SessionVerification] Login error for HIGGSFIELD.AI: Failed after 3 attempts. Last error: This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.
