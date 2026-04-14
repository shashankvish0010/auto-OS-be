{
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
                    "name": "Reddit Content Skimmer",
                    "role": "Reddit Analyst",
                    "instructions": "Visit r/SorceryTCG and skim through the latest posts and comments. Identify topics that have high engagement (e.g., high number of comments or upvotes).",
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
                    "instructions": "Analyze the topics gathered from the Reddit Content Skimmer. Select the top 3 most engaging topics based on community interest and relevance to Sorcery Contested Realm TCG.",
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
                    "y": -100
                },
                "data": {
                    "name": "SEO Article Writer - Article 1",
                    "role": "SEO Writer",
                    "instructions": "Write an SEO-friendly article on the first selected topic. Ensure the article is engaging and informative, with a maximum of 800 words. Include relevant images sourced from sorcerytcg.com or similar official pages if any specific card or product is mentioned.",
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
                            "capability": "web_search",
                            "resolutionReason": "browser_fallback_for_search",
                            "target": "web",
                            "action": "search"
                        }
                    ]
                }
            },
            {
                "id": "4",
                "type": "agentNode",
                "position": {
                    "x": 400,
                    "y": 0
                },
                "data": {
                    "name": "SEO Article Writer - Article 2",
                    "role": "SEO Writer",
                    "instructions": "Write an SEO-friendly article on the second selected topic. Ensure the article is engaging and informative, with a maximum of 800 words. Include relevant images sourced from sorcerytcg.com or similar official pages if any specific card or product is mentioned.",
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
                            "capability": "web_search",
                            "resolutionReason": "browser_fallback_for_search",
                            "target": "web",
                            "action": "search"
                        }
                    ]
                }
            },
            {
                "id": "5",
                "type": "agentNode",
                "position": {
                    "x": 400,
                    "y": 100
                },
                "data": {
                    "name": "SEO Article Writer - Article 3",
                    "role": "SEO Writer",
                    "instructions": "Write an SEO-friendly article on the third selected topic. Ensure the article is engaging and informative, with a maximum of 800 words. Include relevant images sourced from sorcerytcg.com or similar official pages if any specific card or product is mentioned.",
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
                            "capability": "web_search",
                            "resolutionReason": "browser_fallback_for_search",
                            "target": "web",
                            "action": "search"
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
                "label": ""
            },
            {
                "id": "edge-2-3",
                "source": "2",
                "target": "3",
                "label": "Topic 1"
            },
            {
                "id": "edge-2-4",
                "source": "2",
                "target": "4",
                "label": "Topic 2"
            },
            {
                "id": "edge-2-5",
                "source": "2",
                "target": "5",
                "label": "Topic 3"
            }
        ],
        "feasibilityNotes": {
            "isPossible": true,
            "warnings": [
                "Access to Reddit and sorcerytcg.com is required.",
                "Ensure images are sourced from official pages to avoid copyright issues."
            ],
            "requiredInputs": []
        }
    }
}

{
    "success": true,
    "message": "Workflow committed to database successfully.",
    "data": {
        "success": true,
        "workflowId": "7da0a5fc-bd88-42a1-8293-635f8bb92f9f",
        "versionId": "1c8ee9fb-2a80-4b70-8a3d-9ec4a965fca7"
    }
}

{
    "success": true,
    "message": "Credential stored securely in Vault.",
    "data": {
        "id": "02a044c4-a01c-42af-bb8c-7b8192645266",
        "serviceName": "REDDIT"
    }
}

{
    "success": true,
    "message": "Credential stored securely in Vault.",
    "data": {
        "id": "1d93b99e-8e3e-4b95-8d59-a31741bbca8e",
        "serviceName": "SORCERYTCG"
    }
}

{
    "success": true,
    "message": "Workflow enqueued natively inside Trigger.dev mapped as SINGLE_RUN",
    "data": {
        "runId": "85576bf3-1a2d-4f9f-a875-87bb098dc7c0",
        "externalTaskIdentifier": "run_cmnhjdkvq4iyv0hn8sr6ffnwb"
    }
}

{
    "success": true,
    "data": {
        "runId": "85576bf3-1a2d-4f9f-a875-87bb098dc7c0",
        "status": "PENDING",
        "progressPercent": 0,
        "activeAgent": "Initializing...",
        "pendingActions": [],
        "timestamp": "2026-04-02T13:56:40.847Z"
    }
}

