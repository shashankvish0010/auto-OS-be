e03bdb8c49 terminated.
^C2026-04-09 16:14:34:1434 [info]: SIGINT received. Starting graceful shutdown...
2026-04-09 16:14:34:1434 [info]: HTTP server closed.

shashankvishwakarma@Shashanks-MacBook-Air aizen-os-be % npm run dev

> aizen-os-be@1.0.0 dev
> ts-node-dev --respawn --transpile-only src/server.ts

[INFO] 16:14:38 ts-node-dev ver. 2.0.0 (using ts-node ver. 10.9.2, typescript ver. 6.0.2)
[dotenv@17.3.1] injecting env (0) from .env -- tip: ⚙️  specify custom .env file path with { path: '/custom/path/.env' }
^C
shashankvishwakarma@Shashanks-MacBook-Air aizen-os-be % clear
shashankvishwakarma@Shashanks-MacBook-Air aizen-os-be % npm run dev

> aizen-os-be@1.0.0 dev
> ts-node-dev --respawn --transpile-only src/server.ts

[INFO] 16:14:43 ts-node-dev ver. 2.0.0 (using ts-node ver. 10.9.2, typescript ver. 6.0.2)
[dotenv@17.3.1] injecting env (0) from .env -- tip: 🛠️  run anywhere with `dotenvx run -- yourcommand`
2026-04-09 16:14:44:1444 [info]: OS Kernel Active on Port: 8080 | Mode: development
2026-04-09 16:14:46:1446 [http]: GET /api/v1/vault/credentials/verify/80a91feb-1566-4849-a31c-236c56236acb 404 2.436 ms - 73
2026-04-09 16:14:47:1447 [http]: GET /api/v1/vault/credentials/verify/80a91feb-1566-4849-a31c-236c56236acb 404 1.341 ms - 73
2026-04-09 16:14:49:1449 [http]: GET /api/v1/vault/credentials/verify/80a91feb-1566-4849-a31c-236c56236acb 404 0.677 ms - 73
2026-04-09 16:15:24:1524 [info]: Vault credential store requested for service 'HIGGSFIELD.AI'
{
  "tenantId": "e29b41d4-a716-4466-5544-000000000001"
}
2026-04-09 16:15:26:1526 [info]: Vault stored credential for service HIGGSFIELD.AI
{
  "tenantId": "e29b41d4-a716-4466-5544-000000000001"
}
2026-04-09 16:15:26:1526 [http]: POST /api/v1/vault/credentials 201 1989.890 ms - 148
2026-04-09 16:15:26:1526 [info]: Credential verification requested for service 'HIGGSFIELD.AI'
{
  "tenantId": "e29b41d4-a716-4466-5544-000000000001"
}
2026-04-09 16:15:26:1526 [http]: POST /api/v1/vault/credentials/verify 202 4.055 ms - 214
2026-04-09 16:15:26:1526 [http]: GET /api/v1/vault/credentials/verify/46735ba0-00f4-4c23-80fa-6120bc154490 202 0.442 ms - 154
2026-04-09 16:15:27:1527 [info]: Vault Decryption Triggered for service HIGGSFIELD.AI
{
  "tenantId": "e29b41d4-a716-4466-5544-000000000001"
}
2026-04-09 16:15:27:1527 [info]: [SessionVerification] Starting verification for HIGGSFIELD.AI at https://higgsfield.ai
2026-04-09 16:15:27:1527 [info]: [BrowserbaseFactory] Skipping persistent context for tenant e29b41d4-a716-4466-5544-000000000001 (skipPersistentContext=true).
2026-04-09 16:15:29:1529 [info]: [BrowserbaseFactory] Session 3a169eb0-d7af-4190-bdf0-e119b032cf0d created for tenant e29b41d4-a716-4466-5544-000000000001 (context: undefined).
2026-04-09 16:15:29:1529 [info]: [SessionVerification] keepAlive session 3a169eb0-d7af-4190-bdf0-e119b032cf0d created for HIGGSFIELD.AI
2026-04-09 16:15:29:1529 [info]: [Stagehand:init] Using Browserbase credentials
2026-04-09 16:15:29:1529 [info]: [Stagehand:init] Starting browserbase session
2026-04-09 16:15:33:1533 [info]: [Stagehand:init] Browserbase session resumed
2026-04-09 16:15:33:1533 [info]: [BrowserbaseFactory] Stagehand initialized for session 3a169eb0-d7af-4190-bdf0-e119b032cf0d (model: openai/gpt-5.2).
2026-04-09 16:15:33:1533 [info]: [SessionVerification] Live view: https://www.browserbase.com/sessions/3a169eb0-d7af-4190-bdf0-e119b032cf0d
2026-04-09 16:16:08:168 [http]: GET /api/v1/vault/credentials/verify/46735ba0-00f4-4c23-80fa-6120bc154490 202 0.926 ms - 154
2026-04-09 16:16:17:1617 [info]: [SessionVerification] DOM stabilized for HIGGSFIELD.AI.
2026-04-09 16:16:35:1635 [info]: [Stagehand:extraction] Starting extraction using a11y snapshot
AI SDK Warning System: To turn off warning logging, set the AI_SDK_LOG_WARNINGS global to false.
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:16:38:1638 [info]: [Stagehand:aisdk] response
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:16:42:1642 [info]: [Stagehand:aisdk] response
2026-04-09 16:16:42:1642 [info]: [Stagehand:extraction] Extraction completed successfully
2026-04-09 16:16:42:1642 [info]: [SessionVerification] HIGGSFIELD.AI page discovery: {"pageType":"HAS_LOGIN_LINK","loginLinkText":"Login"}
2026-04-09 16:16:42:1642 [info]: [SessionVerification] Found login link "Login" on HIGGSFIELD.AI — navigating to login page...
2026-04-09 16:16:42:1642 [info]: [Stagehand:agent] Creating v3 agent instance
2026-04-09 16:16:42:1642 [info]: [Stagehand:agent] Warning: "gpt-5.2" may not perform well in hybrid mode. See recommended models: https://docs.stagehand.dev/v3/basics/agent#hybrid-mode
2026-04-09 16:16:44:1644 [info]: [Stagehand:agent] Agent calling tool: screenshot
2026-04-09 16:16:44:1644 [info]: [Stagehand:agent] Agent calling tool: ariaTree
2026-04-09 16:17:02:172 [http]: GET /api/v1/vault/credentials/verify/46735ba0-00f4-4c23-80fa-6120bc154490 202 3.089 ms - 154
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:17:07:177 [info]: [Stagehand:agent] Agent calling tool: click
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:17:24:1724 [info]: [Stagehand:agent] Agent calling tool: wait
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:17:40:1740 [info]: [Stagehand:agent] Agent calling tool: click
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:17:54:1754 [info]: [Stagehand:agent] Agent calling tool: wait
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:18:04:184 [info]: [Stagehand:agent] Agent calling tool: click
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:18:13:1813 [info]: [Stagehand:agent] Agent calling tool: wait
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:18:24:1824 [info]: [Stagehand:agent] Agent calling tool: click
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:18:34:1834 [info]: [Stagehand:agent] Agent calling tool: goto
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:18:46:1846 [info]: [Stagehand:agent] Agent calling tool: wait
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:18:53:1853 [info]: [Stagehand:agent] Agent calling tool: done
2026-04-09 16:19:00:190 [info]: [Stagehand:agent] Task completed
2026-04-09 16:19:02:192 [info]: [SessionVerification] Navigated to login page for HIGGSFIELD.AI
2026-04-09 16:19:02:192 [info]: [Stagehand:agent] Creating v3 agent instance
2026-04-09 16:19:02:192 [info]: [Stagehand:agent] Warning: "gpt-5.2" may not perform well in hybrid mode. See recommended models: https://docs.stagehand.dev/v3/basics/agent#hybrid-mode
2026-04-09 16:19:04:194 [info]: [Stagehand:agent] Agent calling tool: goto
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:19:10:1910 [info]: [Stagehand:agent] Agent calling tool: screenshot
2026-04-09 16:19:10:1910 [info]: [Stagehand:agent] Agent calling tool: ariaTree
2026-04-09 16:19:18:1918 [http]: GET /api/v1/vault/credentials/verify/46735ba0-00f4-4c23-80fa-6120bc154490 202 1.992 ms - 154
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:19:25:1925 [info]: [Stagehand:agent] Agent calling tool: click
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:19:33:1933 [info]: [Stagehand:agent] Agent calling tool: wait
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:19:43:1943 [info]: [Stagehand:agent] Agent calling tool: click
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:19:51:1951 [info]: [Stagehand:agent] Agent calling tool: wait
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:19:59:1959 [info]: [Stagehand:agent] Agent calling tool: click
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:20:06:206 [info]: [Stagehand:agent] Agent calling tool: wait
AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:20:13:2013 [info]: [Stagehand:agent] Agent calling tool: click
^C2026-04-09 16:20:17:2017 [info]: SIGINT received. Starting graceful shutdown...
2026-04-09 16:20:17:2017 [info]: [BrowserbaseFactory] Graceful shutdown: terminating 1 active session(s).

shashankvishwakarma@Shashanks-MacBook-Air aizen-os-be % AI SDK Warning: The "temperature" setting is not supported by this model - temperature is not supported for reasoning models
2026-04-09 16:20:19:2019 [info]: [BrowserbaseFactory] Session 3a169eb0-d7af-4190-bdf0-e119b032cf0d terminated.
2026-04-09 16:20:19:2019 [info]: HTTP server closed.
[shutdown-supervisor] Ending Browserbase session 3a169eb0-d7af-4190-bdf0-e119b032cf0d (reason=Stagehand process completed)
