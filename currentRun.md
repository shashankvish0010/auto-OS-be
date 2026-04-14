{
    "success": true,
    "message": "Draft successfully generated.",
    "draft": {
        "status": "DRAFTED",
        "nodes": [
            {
                "id": "n1",
                "type": "agentNode",
                "position": {
                    "x": 0,
                    "y": 0
                },
                "data": {
                    "name": "Reddit Discovery: Identify latest high-engagement threads on r/SorceryTCG",
                    "role": "Reddit Analyst",
                    "instructions": "Open r/SorceryTCG in a browser. Sort by 'Hot' and 'New' (and if available, 'Top' for past week/month). Collect a shortlist of 10–20 threads that are both recent and high-engagement. For each thread, capture: title, URL, post date/time, upvotes score, number of comments, flair (if any), and a 1–2 sentence summary of the topic. Prioritize threads with high comment velocity and substantive discussion (not just memes unless they drive meaningful discussion). Output a ranked list of the top 5–8 candidate topics with evidence (metrics + links).",
                    "tools": [
                        {
                            "type": "BROWSER",
                            "capability": "reddit_skim",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_reddit",
                            "target": "reddit",
                            "action": "skim"
                        },
                        {
                            "type": "BROWSER",
                            "capability": "reddit_scrape",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_reddit",
                            "target": "reddit",
                            "action": "scrape"
                        },
                        {
                            "type": "NATIVE",
                            "capability": "target_analyze",
                            "resolutionReason": "native_llm_capability",
                            "target": "target",
                            "action": "analyze"
                        },
                        {
                            "type": "NATIVE",
                            "capability": "search",
                            "resolutionReason": "native_llm_capability",
                            "target": "unknown",
                            "action": "search"
                        }
                    ]
                }
            },
            {
                "id": "n2",
                "type": "agentNode",
                "position": {
                    "x": 350,
                    "y": 0
                },
                "data": {
                    "name": "Reddit Deep Dive: Extract engaging angles from comments for selected threads",
                    "role": "Community Insights Miner",
                    "instructions": "Using the top 5–8 candidate threads from n1, open each thread and extract the most upvoted and most replied-to comment chains. Identify recurring questions, disagreements, deckbuilding advice, rules confusion, product availability chatter, meta trends, and beginner pain points. For each thread, produce: (a) 5–10 bullet 'insight nuggets' phrased as reader problems/curiosities, (b) notable quotes paraphrased (no verbatim long quotes), (c) suggested SEO angles/keywords. Consolidate across threads into 3 final article topic briefs with: working title, target reader persona, search intent, primary keyword, 3–5 secondary keywords, and outline headings (H2/H3).",
                    "tools": [
                        {
                            "type": "BROWSER",
                            "capability": "reddit_scrape",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_reddit",
                            "target": "reddit",
                            "action": "scrape"
                        },
                        {
                            "type": "NATIVE",
                            "capability": "summarize",
                            "resolutionReason": "native_llm_capability",
                            "target": "unknown",
                            "action": "summarize"
                        },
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
                "id": "n3",
                "type": "agentNode",
                "position": {
                    "x": 700,
                    "y": -150
                },
                "data": {
                    "name": "Official Image Sourcing: Gather exact card/product images from sorcerytcg.com (Article 1)",
                    "role": "Official Asset Curator",
                    "instructions": "From Article 1 brief (from n2), identify any specific Sorcery: Contested Realm cards/products that will be mentioned. For each, locate the official page on sorcerytcg.com or another official Sorcery site/source that hosts the exact product/card image. Capture: page URL, direct image URL (if accessible), image alt text suggestion, and usage notes. Provide 1–3 images maximum for Article 1, only if directly relevant to the text. If no official image is available, recommend omitting the image rather than using unofficial sources.",
                    "tools": [
                        {
                            "type": "BROWSER",
                            "capability": "sorcerytcg.com_skim",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_sorcerytcg.com",
                            "target": "sorcerytcg.com",
                            "action": "skim"
                        },
                        {
                            "type": "BROWSER",
                            "capability": "sorcerytcg.com_scrape",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_sorcerytcg.com",
                            "target": "sorcerytcg.com",
                            "action": "scrape"
                        },
                        {
                            "type": "NATIVE",
                            "capability": "search",
                            "resolutionReason": "native_llm_capability",
                            "target": "unknown",
                            "action": "search"
                        }
                    ]
                }
            },
            {
                "id": "n4",
                "type": "agentNode",
                "position": {
                    "x": 700,
                    "y": 0
                },
                "data": {
                    "name": "Official Image Sourcing: Gather exact card/product images from sorcerytcg.com (Article 2)",
                    "role": "Official Asset Curator",
                    "instructions": "From Article 2 brief (from n2), identify any specific Sorcery: Contested Realm cards/products that will be mentioned. For each, locate the official page on sorcerytcg.com or another official Sorcery site/source that hosts the exact product/card image. Capture: page URL, direct image URL (if accessible), image alt text suggestion, and usage notes. Provide 1–3 images maximum for Article 2, only if directly relevant to the text. If no official image is available, recommend omitting the image rather than using unofficial sources.",
                    "tools": [
                        {
                            "type": "BROWSER",
                            "capability": "sorcerytcg.com_skim",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_sorcerytcg.com",
                            "target": "sorcerytcg.com",
                            "action": "skim"
                        },
                        {
                            "type": "BROWSER",
                            "capability": "sorcerytcg.com_scrape",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_sorcerytcg.com",
                            "target": "sorcerytcg.com",
                            "action": "scrape"
                        },
                        {
                            "type": "NATIVE",
                            "capability": "search",
                            "resolutionReason": "native_llm_capability",
                            "target": "unknown",
                            "action": "search"
                        }
                    ]
                }
            },
            {
                "id": "n5",
                "type": "agentNode",
                "position": {
                    "x": 700,
                    "y": 150
                },
                "data": {
                    "name": "Official Image Sourcing: Gather exact card/product images from sorcerytcg.com (Article 3)",
                    "role": "Official Asset Curator",
                    "instructions": "From Article 3 brief (from n2), identify any specific Sorcery: Contested Realm cards/products that will be mentioned. For each, locate the official page on sorcerytcg.com or another official Sorcery site/source that hosts the exact product/card image. Capture: page URL, direct image URL (if accessible), image alt text suggestion, and usage notes. Provide 1–3 images maximum for Article 3, only if directly relevant to the text. If no official image is available, recommend omitting the image rather than using unofficial sources.",
                    "tools": [
                        {
                            "type": "BROWSER",
                            "capability": "sorcerytcg.com_skim",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_sorcerytcg.com",
                            "target": "sorcerytcg.com",
                            "action": "skim"
                        },
                        {
                            "type": "BROWSER",
                            "capability": "sorcerytcg.com_scrape",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_sorcerytcg.com",
                            "target": "sorcerytcg.com",
                            "action": "scrape"
                        },
                        {
                            "type": "NATIVE",
                            "capability": "search",
                            "resolutionReason": "native_llm_capability",
                            "target": "unknown",
                            "action": "search"
                        }
                    ]
                }
            },
            {
                "id": "n6",
                "type": "agentNode",
                "position": {
                    "x": 1050,
                    "y": -150
                },
                "data": {
                    "name": "SEO Article Writing: Draft Article 1 (max 800 words) with relevant official images",
                    "role": "SEO Writer",
                    "instructions": "Write Article 1 based on the brief from n2 and the official image assets from n3. Requirements: max 800 words; SEO-friendly; include a compelling title (<= 60 chars), meta description (<= 155 chars), URL slug suggestion, and structured headings (H2/H3). Include 1–3 images only if provided by n3; embed as markdown with the official page link and image URL if allowed, otherwise include as 'Image suggestion' with source link. Mention Sorcery: Contested Realm accurately; avoid unverifiable claims. End with a short FAQ (3 questions) derived from Reddit comment pain points and a clear CTA (e.g., join community, learn rules, explore products).",
                    "tools": [
                        {
                            "type": "NATIVE",
                            "capability": "write",
                            "resolutionReason": "native_llm_capability",
                            "target": "unknown",
                            "action": "write"
                        },
                        {
                            "type": "NATIVE",
                            "capability": "text_generate",
                            "resolutionReason": "native_llm_capability",
                            "target": "text",
                            "action": "generate"
                        },
                        {
                            "type": "NATIVE",
                            "capability": "edit",
                            "resolutionReason": "native_llm_capability",
                            "target": "unknown",
                            "action": "edit"
                        }
                    ]
                }
            },
            {
                "id": "n7",
                "type": "agentNode",
                "position": {
                    "x": 1050,
                    "y": 0
                },
                "data": {
                    "name": "SEO Article Writing: Draft Article 2 (max 800 words) with relevant official images",
                    "role": "SEO Writer",
                    "instructions": "Write Article 2 based on the brief from n2 and the official image assets from n4. Requirements: max 800 words; SEO-friendly; include a compelling title (<= 60 chars), meta description (<= 155 chars), URL slug suggestion, and structured headings (H2/H3). Include 1–3 images only if provided by n4; embed as markdown with the official page link and image URL if allowed, otherwise include as 'Image suggestion' with source link. Mention Sorcery: Contested Realm accurately; avoid unverifiable claims. End with a short FAQ (3 questions) derived from Reddit comment pain points and a clear CTA.",
                    "tools": [
                        {
                            "type": "NATIVE",
                            "capability": "write",
                            "resolutionReason": "native_llm_capability",
                            "target": "unknown",
                            "action": "write"
                        },
                        {
                            "type": "NATIVE",
                            "capability": "text_generate",
                            "resolutionReason": "native_llm_capability",
                            "target": "text",
                            "action": "generate"
                        },
                        {
                            "type": "NATIVE",
                            "capability": "edit",
                            "resolutionReason": "native_llm_capability",
                            "target": "unknown",
                            "action": "edit"
                        }
                    ]
                }
            },
            {
                "id": "n8",
                "type": "agentNode",
                "position": {
                    "x": 1050,
                    "y": 150
                },
                "data": {
                    "name": "SEO Article Writing: Draft Article 3 (max 800 words) with relevant official images",
                    "role": "SEO Writer",
                    "instructions": "Write Article 3 based on the brief from n2 and the official image assets from n5. Requirements: max 800 words; SEO-friendly; include a compelling title (<= 60 chars), meta description (<= 155 chars), URL slug suggestion, and structured headings (H2/H3). Include 1–3 images only if provided by n5; embed as markdown with the official page link and image URL if allowed, otherwise include as 'Image suggestion' with source link. Mention Sorcery: Contested Realm accurately; avoid unverifiable claims. End with a short FAQ (3 questions) derived from Reddit comment pain points and a clear CTA.",
                    "tools": [
                        {
                            "type": "NATIVE",
                            "capability": "write",
                            "resolutionReason": "native_llm_capability",
                            "target": "unknown",
                            "action": "write"
                        },
                        {
                            "type": "NATIVE",
                            "capability": "text_generate",
                            "resolutionReason": "native_llm_capability",
                            "target": "text",
                            "action": "generate"
                        },
                        {
                            "type": "NATIVE",
                            "capability": "edit",
                            "resolutionReason": "native_llm_capability",
                            "target": "unknown",
                            "action": "edit"
                        }
                    ]
                }
            },
            {
                "id": "n9",
                "type": "agentNode",
                "position": {
                    "x": 1400,
                    "y": -150
                },
                "data": {
                    "name": "Google Docs Export: Save Article 1 to user's Google Drive as a Google Doc",
                    "role": "Google Workspace Publisher",
                    "instructions": "Create a new Google Doc in the user's Google account titled with Article 1 title. Paste the article content with headings preserved. Insert images only if they are official and accessible; otherwise include the image as a linked reference section. Ensure the doc is cleanly formatted (Title, headings, bullets). Return the Google Doc URL.",
                    "tools": [
                        {
                            "type": "BROWSER",
                            "capability": "docs.google.com_target_perform",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_docs.google.com_target",
                            "target": "docs.google.com_target",
                            "action": "perform"
                        },
                        {
                            "type": "BROWSER",
                            "capability": "target_perform",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "public_browser_fallback_for_perform",
                            "target": "target",
                            "action": "perform"
                        }
                    ]
                }
            },
            {
                "id": "n10",
                "type": "agentNode",
                "position": {
                    "x": 1400,
                    "y": 0
                },
                "data": {
                    "name": "Google Docs Export: Save Article 2 to user's Google Drive as a Google Doc",
                    "role": "Google Workspace Publisher",
                    "instructions": "Create a new Google Doc in the user's Google account titled with Article 2 title. Paste the article content with headings preserved. Insert images only if they are official and accessible; otherwise include the image as a linked reference section. Ensure the doc is cleanly formatted (Title, headings, bullets). Return the Google Doc URL.",
                    "tools": [
                        {
                            "type": "BROWSER",
                            "capability": "docs.google.com_target_perform",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_docs.google.com_target",
                            "target": "docs.google.com_target",
                            "action": "perform"
                        },
                        {
                            "type": "BROWSER",
                            "capability": "target_perform",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "public_browser_fallback_for_perform",
                            "target": "target",
                            "action": "perform"
                        }
                    ]
                }
            },
            {
                "id": "n11",
                "type": "agentNode",
                "position": {
                    "x": 1400,
                    "y": 150
                },
                "data": {
                    "name": "Google Docs Export: Save Article 3 to user's Google Drive as a Google Doc",
                    "role": "Google Workspace Publisher",
                    "instructions": "Create a new Google Doc in the user's Google account titled with Article 3 title. Paste the article content with headings preserved. Insert images only if they are official and accessible; otherwise include the image as a linked reference section. Ensure the doc is cleanly formatted (Title, headings, bullets). Return the Google Doc URL.",
                    "tools": [
                        {
                            "type": "BROWSER",
                            "capability": "docs.google.com_target_perform",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_docs.google.com_target",
                            "target": "docs.google.com_target",
                            "action": "perform"
                        },
                        {
                            "type": "BROWSER",
                            "capability": "target_perform",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "public_browser_fallback_for_perform",
                            "target": "target",
                            "action": "perform"
                        }
                    ]
                }
            }
        ],
        "edges": [
            {
                "id": "edge-n1-n2",
                "source": "n1",
                "target": "n2",
                "label": "On success"
            },
            {
                "id": "edge-n2-n3",
                "source": "n2",
                "target": "n3",
                "label": "After Article 1 brief finalized"
            },
            {
                "id": "edge-n2-n4",
                "source": "n2",
                "target": "n4",
                "label": "After Article 2 brief finalized"
            },
            {
                "id": "edge-n2-n5",
                "source": "n2",
                "target": "n5",
                "label": "After Article 3 brief finalized"
            },
            {
                "id": "edge-n3-n6",
                "source": "n3",
                "target": "n6",
                "label": "On success"
            },
            {
                "id": "edge-n4-n7",
                "source": "n4",
                "target": "n7",
                "label": "On success"
            },
            {
                "id": "edge-n5-n8",
                "source": "n5",
                "target": "n8",
                "label": "On success"
            },
            {
                "id": "edge-n6-n9",
                "source": "n6",
                "target": "n9",
                "label": "When Article 1 approved/final"
            },
            {
                "id": "edge-n7-n10",
                "source": "n7",
                "target": "n10",
                "label": "When Article 2 approved/final"
            },
            {
                "id": "edge-n8-n11",
                "source": "n8",
                "target": "n11",
                "label": "When Article 3 approved/final"
            }
        ],
        "feasibilityNotes": {
            "isPossible": true,
            "warnings": [
                "Saving to Google Docs requires the user to be logged into Google in the browser session (or provide an authenticated method).",
                "Reddit may rate-limit scraping; extraction will rely on what is publicly visible without login.",
                "Official image embedding/hotlinking depends on sorcerytcg.com permissions; if uncertain, the workflow will include images as linked references rather than embedded files."
            ],
            "requiredInputs": [
                {
                    "agentName": "Google Docs Export: Save Article 1 to user's Google Drive as a Google Doc",
                    "type": "CREDENTIALS",
                    "platform": "DOCS.GOOGLE.COM_TARGET",
                    "reason": "Action 'perform' on DOCS.GOOGLE.COM_TARGET requires an authenticated session. No credential found in Vault."
                },
                {
                    "agentName": "Google Docs Export: Save Article 2 to user's Google Drive as a Google Doc",
                    "type": "CREDENTIALS",
                    "platform": "DOCS.GOOGLE.COM_TARGET",
                    "reason": "Action 'perform' on DOCS.GOOGLE.COM_TARGET requires an authenticated session. No credential found in Vault."
                },
                {
                    "agentName": "Google Docs Export: Save Article 3 to user's Google Drive as a Google Doc",
                    "type": "CREDENTIALS",
                    "platform": "DOCS.GOOGLE.COM_TARGET",
                    "reason": "Action 'perform' on DOCS.GOOGLE.COM_TARGET requires an authenticated session. No credential found in Vault."
                }
            ]
        }
    }
}

{
    "success": true,
    "message": "Workflow committed to database successfully.",
    "workflowId": "a1206e84-0535-411e-a66f-1e1882c4a6c5",
    "versionId": "a23a242e-639f-4c27-a661-c14b427c8458",
    "credsNeeded": []
}

{
    "success": true,
    "message": "Workflow successfully verified mathematically mapping Zod constraints.",
    "data": {
        "id": "4615a40a-0a7c-4c43-9e8c-7304c8ec8608",
        "workflowVersionId": "a23a242e-639f-4c27-a661-c14b427c8458",
        "isValid": true,
        "compilationErrors": [],
        "langgraphHash": "ebb64c3893c79554a60f557c76842902df43206f4b9af1487e2aa065669b2ead",
        "verifiedAt": "2026-04-04T12:49:21.835Z"
    }
}

{
    "success": true,
    "message": "Workflow enqueued natively inside Trigger.dev mapped as SINGLE_RUN",
    "data": {
        "runId": "850f0203-2658-4743-b54e-8ed795cc01ad",
        "externalTaskIdentifier": "run_cmnkbxnhb3bk60in368r9a28x"
    }
}