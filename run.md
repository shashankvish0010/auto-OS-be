So on api call: http://localhost:8080/api/v1/workflows/draft

payload was passed: {"tenantId":"e29b41d4-a716-4466-5544-000000000001","prompt":"Generate SEO friendly article for Sorcery Contested Realm TCG. Visit r/SorceryTCG and analyze latest posts and comments, gather highly engaging topics from those. and based on the topics create 3 articles. Also add only relevant images within the article if article mention of any card or product which you can source from sorcerytcg.com or similar official pages which contains the exact image. Each article should be max of 800words"}

response: {
    "success": true,
    "message": "Draft successfully generated.",
    "draft": {
        "status": "DRAFTED",
        "nodes": [
            {
                "id": "1",
                "type": "agentNode",
                "position": {
                    "x": 0,
                    "y": 0
                },
                "data": {
                    "name": "Reddit Skimmer",
                    "role": "Reddit Analyst",
                    "instructions": "Visit r/SorceryTCG and skim through the latest posts and comments to identify highly engaging topics related to Sorcery Contested Realm TCG. Focus on posts with high engagement (likes, comments) and note down the topics discussed.",
                    "tools": [
                        {
                            "type": "BROWSER",
                            "capability": "target_skim",
                            "resolutionReason": "browser_fallback_for_skim",
                            "target": "target",
                            "action": "skim"
                        }
                    ]
                }
            },
            {
                "id": "2",
                "type": "agentNode",
                "position": {
                    "x": 200,
                    "y": 0
                },
                "data": {
                    "name": "Topic Analyzer",
                    "role": "Content Strategist",
                    "instructions": "Analyze the topics gathered from the Reddit Skimmer. Identify the top 3 most engaging topics that can be expanded into articles. Ensure the topics are diverse and cover different aspects of Sorcery Contested Realm TCG.",
                    "tools": [
                        {
                            "type": "NATIVE",
                            "capability": "text_analyze",
                            "resolutionReason": "native_llm_capability",
                            "target": "text",
                            "action": "analyze"
                        }
                    ]
                }
            },
            {
                "id": "3",
                "type": "agentNode",
                "position": {
                    "x": 400,
                    "y": 0
                },
                "data": {
                    "name": "SEO Article Writer",
                    "role": "SEO Writer",
                    "instructions": "For each of the 3 topics identified, write an SEO-friendly article. Each article should be a maximum of 800 words. Incorporate relevant keywords naturally throughout the text. If the article mentions any specific card or product, source relevant images from sorcerytcg.com or similar official pages and include them in the article.",
                    "tools": [
                        {
                            "type": "NATIVE",
                            "capability": "write",
                            "resolutionReason": "native_llm_capability",
                            "target": "unknown",
                            "action": "write"
                        },
                        {
                            "type": "BROWSER",
                            "capability": "web_scrape",
                            "resolutionReason": "browser_fallback_for_scrape",
                            "target": "web",
                            "action": "scrape"
                        }
                    ]
                }
            }
        ],
        "edges": [
            {
                "id": "edge-1-2",
                "source": "1",
                "target": "2",
                "label": "On success"
            },
            {
                "id": "edge-2-3",
                "source": "2",
                "target": "3",
                "label": "On success"
            }
        ],
        "feasibilityNotes": {
            "isPossible": true,
            "warnings": [
                "Access to r/SorceryTCG requires internet connectivity and may require login credentials.",
                "Sourcing images from sorcerytcg.com requires access to the website and may require permissions."
            ],
            "requiredInputs": []
        }
    }
}

then i directly called: http://localhost:8080/api/v1/workflows/commit

payload: {"tenantId":"e29b41d4-a716-4466-5544-000000000001","draftName":"Sorcery TCG v2","reactFlowNodes":[{"id":"1","type":"agentNode","position":{"x":0,"y":0},"data":{"name":"Reddit Skimmer","role":"Reddit Analyst","instructions":"Visit r/SorceryTCG and skim through the latest posts and comments to identify highly engaging topics related to Sorcery Contested Realm TCG. Focus on posts with high engagement (likes, comments) and note down the topics discussed.","tools":[{"type":"BROWSER","capability":"target_skim","resolutionReason":"browser_fallback_for_skim","target":"target","action":"skim"}]},"measured":{"width":276,"height":173}},{"id":"2","type":"agentNode","position":{"x":200,"y":0},"data":{"name":"Topic Analyzer","role":"Content Strategist","instructions":"Analyze the topics gathered from the Reddit Skimmer. Identify the top 3 most engaging topics that can be expanded into articles. Ensure the topics are diverse and cover different aspects of Sorcery Contested Realm TCG.","tools":[{"type":"NATIVE","capability":"text_analyze","resolutionReason":"native_llm_capability","target":"text","action":"analyze"}]},"measured":{"width":276,"height":173}},{"id":"3","type":"agentNode","position":{"x":400,"y":0},"data":{"name":"SEO Article Writer","role":"SEO Writer","instructions":"For each of the 3 topics identified, write an SEO-friendly article. Each article should be a maximum of 800 words. Incorporate relevant keywords naturally throughout the text. If the article mentions any specific card or product, source relevant images from sorcerytcg.com or similar official pages and include them in the article.","tools":[{"type":"NATIVE","capability":"write","resolutionReason":"native_llm_capability","target":"unknown","action":"write"},{"type":"BROWSER","capability":"web_scrape","resolutionReason":"browser_fallback_for_scrape","target":"web","action":"scrape"}]},"measured":{"width":276,"height":173}}],"reactFlowEdges":[{"id":"edge-1-2","source":"1","target":"2","label":"On success"},{"id":"edge-2-3","source":"2","target":"3","label":"On success"}]}

response was: {
    "success": true,
    "message": "Workflow committed to database successfully.",
    "data": {
        "success": true,
        "workflowId": "7da0a5fc-bd88-42a1-8293-635f8bb92f9f",
        "versionId": "1c8ee9fb-2a80-4b70-8a3d-9ec4a965fca7"
    }
}

that's it after this. Here is the **correct and complete "Full Preparation" flow** with the missing APIs you need to call:

---

### Step 3: Vault Credential Provisioning (Pre-flight Gatekeeper)

Before we can verify or launch, any tool requiring a login (like a `BROWSER` tool visiting Reddit) needs a credential in the Vault.

**POST http://localhost:8080/api/v1/vault/credentials**

payload: 
```json
{
  "tenantId": "e29b41d4-a716-4466-5544-000000000001",
  "serviceName": "REDDIT",
  "credential": "your_secure_password_or_token"
}
```

response:
```json
{
    "success": true,
    "message": "Credential stored securely in Vault.",
    "data": { "id": "uuid-123", "serviceName": "REDDIT" }
}
```

---

### Step 4: Pre-flight Verification

This step compiles the draft into a deterministic graph. **Execution is impossible without this step.**

**POST http://localhost:8080/api/v1/workflows/verify**

payload:
```json
{
  "workflowVersionId": "1c8ee9fb-2a80-4b70-8a3d-9ec4a965fca7"
}
```

response:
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

---

### Step 5: Durable Launch

Now we actually trigger the background execution via Trigger.dev.

**POST http://localhost:8080/api/v1/workflows/launch**

payload:
```json
{
  "tenantId": "e29b41d4-a716-4466-5544-000000000001",
  "workflowVersionId": "1c8ee9fb-2a80-4b70-8a3d-9ec4a965fca7",
  "mode": "SINGLE_RUN",
  "inputs": { "prompt": "Process Sorcery TCG articles" }
}
```

response:
```json
{
    "success": true,
    "message": "Workflow enqueued natively inside Trigger.dev mapped as SINGLE_RUN",
    "data": {
        "runId": "run-uuid-789",
        "externalTaskIdentifier": "tr_execution_456"
    }
}
```

---

### Step 6: Runtime Monitoring (Polling)

Call this every 3-5 seconds to check progress.

**GET http://localhost:8080/api/v1/workflows/runs/{{runId}}/status**

response:
```json
{
    "success": true,
    "data": {
        "status": "RUNNING",
        "currentStep": 2,
        "totalSteps": 3,
        "activeAgent": "Topic Analyzer",
        "lastOutput": "Analyzing highly engaging topics from Reddit skimmer...",
        "isActionRequired": false
    }
}
```

---

### Step 7: Asset Retrieval

Once status is `COMPLETED`, retrieve the final links/images.

**GET http://localhost:8080/api/v1/workflows/runs/{{runId}}/assets**

response:
```json
{
    "success": true,
    "assets": {
        "articles": [
          {"title": "The Rise of Sorcery...", "url": "https://s3.amazonaws.com/..."}
        ]
    }
}