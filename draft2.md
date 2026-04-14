{
    "success": true,
    "message": "Draft successfully generated.",
    "draft": {
        "status": "DRAFTED",
        "nodes": [
            {
                "id": "n0",
                "type": "agentNode",
                "position": {
                    "x": 0,
                    "y": 0
                },
                "data": {
                    "name": "Collect requirements + credentials gate",
                    "role": "Project Orchestrator",
                    "instructions": "1) Confirm target Google account (email) for saving Docs.\n2) Ask user for REQUIRED_INPUT: API_CREDENTIALS for Reddit (OAuth) OR confirm permission to use public web scraping if API not available.\n3) Ask whether to use Google Docs API via connected tool (google_docs_write) and confirm destination folder (or create a new folder name).\n4) Ask for preferred SEO geo/locale (US/UK/global) and audience level (beginner/advanced).\n5) Confirm timeframe definition for “latest posts” (e.g., last 7 days / last 30 days) and what counts as “top engaging” (upvotes+comments, comment velocity, etc.).",
                    "tools": [
                        {
                            "type": "NATIVE",
                            "capability": "reasoning",
                            "resolutionReason": "native_llm_capability",
                            "target": "unknown",
                            "action": "reasoning"
                        }
                    ]
                }
            },
            {
                "id": "n1",
                "type": "agentNode",
                "position": {
                    "x": 900,
                    "y": 450
                },
                "data": {
                    "name": "Ingest official Sorcery TCG product/card images (durable assets)",
                    "role": "Media Librarian",
                    "instructions": "1) Identify official image sources for Sorcery: primarily sorcerytcg.com and any explicitly official domains (publisher/storefront) that host exact card/product images.\n2) For each image needed later, ingest it using media_manager_ingest so we have durable internal asset references.\n3) Create a small catalog: asset_id, card/product name, source URL, usage notes (alt text).\n4) If official site blocks hotlinking or requires JS rendering, use web scraping only to locate the image URL, then ingest via media_manager_ingest.\n5) Output: a ready-to-use asset map for writers.",
                    "tools": [
                        {
                            "type": "BROWSER",
                            "capability": "media_manager_ingest",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_media_manager",
                            "target": "media_manager",
                            "action": "ingest"
                        },
                        {
                            "type": "NATIVE",
                            "capability": "web_search",
                            "resolutionReason": "native_llm_capability",
                            "target": "web",
                            "action": "search"
                        }
                    ]
                }
            },
            {
                "id": "n2",
                "type": "agentNode",
                "position": {
                    "x": 450,
                    "y": 0
                },
                "data": {
                    "name": "Reddit engagement research: r/SorceryTCG latest posts + comments",
                    "role": "Reddit Community Analyst",
                    "instructions": "1) Access r/SorceryTCG.\n2) Collect latest posts within the agreed timeframe.\n3) For each post, capture: title, URL, upvotes, comment count, posting time, flair (if any).\n4) Open top ~10 engaging posts (by upvotes+comments) and scrape top comments (at least top 10 comments or until themes repeat).\n5) Extract engaging topics and pain points: rules questions, deckbuilding, meta, product availability, events, card spotlights, controversies.\n6) Produce a ranked list of 8–12 topic candidates with evidence: post links, engagement metrics, representative quotes (short), and suggested SEO keywords.\n7) Provide 3 recommended article angles optimized for search intent (informational/commercial/transactional) based on the highest-engagement themes.",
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
                    "x": 650,
                    "y": 150
                },
                "data": {
                    "name": "Select 3 final article topics + outlines + image needs",
                    "role": "SEO Editor",
                    "instructions": "1) From the ranked topic candidates, select 3 topics that are distinct (no overlap) and high-intent.\n2) For each article, define:\n   - Working title (SEO-friendly)\n   - Primary keyword + 3–6 secondary keywords\n   - Search intent (informational/commercial)\n   - H1/H2/H3 outline\n   - Any card/product mentions that require official images\n   - Internal image plan: 1–3 images max per article, only if directly relevant\n3) Ensure each article can be completed within 800 words.\n4) Output a structured brief for each article and a consolidated list of card/product image requirements for n1.",
                    "tools": [
                        {
                            "type": "NATIVE",
                            "capability": "reasoning",
                            "resolutionReason": "native_llm_capability",
                            "target": "unknown",
                            "action": "reasoning"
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
                "id": "n4",
                "type": "agentNode",
                "position": {
                    "x": 900,
                    "y": 0
                },
                "data": {
                    "name": "Write Article 1 (max 800 words)",
                    "role": "TCG SEO Writer",
                    "instructions": "Write Article 1 following the brief from n3.\nRequirements:\n- Max 800 words.\n- SEO: include primary keyword in title, first paragraph, and one H2.\n- Structure: Title (H1), short intro, 3–5 H2 sections, conclusion, and a short FAQ (2–4 Qs).\n- Use clear, accurate Sorcery: Contested Realm terminology.\n- If mentioning any card/product, insert the ingested image(s) from n1 at the most relevant section with caption + alt text.\n- Add a short “Sources/References” section linking to the relevant Reddit threads (URLs) and official Sorcery pages used for images.\nOutput in Google Docs-friendly markdown-like formatting (headings, bullets).",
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
                        }
                    ]
                }
            },
            {
                "id": "n5",
                "type": "agentNode",
                "position": {
                    "x": 900,
                    "y": 150
                },
                "data": {
                    "name": "Write Article 2 (max 800 words)",
                    "role": "TCG SEO Writer",
                    "instructions": "Write Article 2 following the brief from n3.\nRequirements:\n- Max 800 words.\n- SEO: include primary keyword in title, first paragraph, and one H2.\n- Structure: Title (H1), short intro, 3–5 H2 sections, conclusion, and a short FAQ (2–4 Qs).\n- If mentioning any card/product, insert the ingested image(s) from n1 with caption + alt text.\n- Add “Sources/References” with Reddit thread URLs and official pages used for images.\nOutput in Google Docs-friendly formatting.",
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
                        }
                    ]
                }
            },
            {
                "id": "n6",
                "type": "agentNode",
                "position": {
                    "x": 900,
                    "y": 300
                },
                "data": {
                    "name": "Write Article 3 (max 800 words)",
                    "role": "TCG SEO Writer",
                    "instructions": "Write Article 3 following the brief from n3.\nRequirements:\n- Max 800 words.\n- SEO: include primary keyword in title, first paragraph, and one H2.\n- Structure: Title (H1), short intro, 3–5 H2 sections, conclusion, and a short FAQ (2–4 Qs).\n- If mentioning any card/product, insert the ingested image(s) from n1 with caption + alt text.\n- Add “Sources/References” with Reddit thread URLs and official pages used for images.\nOutput in Google Docs-friendly formatting.",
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
                        }
                    ]
                }
            },
            {
                "id": "n7",
                "type": "agentNode",
                "position": {
                    "x": 1150,
                    "y": 0
                },
                "data": {
                    "name": "Save Article 1 to Google Docs",
                    "role": "Google Docs Publisher",
                    "instructions": "1) Create a Google Doc titled per Article 1 final title.\n2) Paste formatted content.\n3) Insert ingested images in the correct locations with captions and alt text.\n4) Place the doc in the user-specified folder (or root if none).\n5) Return the Google Doc URL.",
                    "tools": [
                        {
                            "type": "NATIVE",
                            "capability": "google_docs_write",
                            "resolutionReason": "native_llm_capability",
                            "target": "google_docs",
                            "action": "write"
                        }
                    ]
                }
            },
            {
                "id": "n8",
                "type": "agentNode",
                "position": {
                    "x": 1150,
                    "y": 150
                },
                "data": {
                    "name": "Save Article 2 to Google Docs",
                    "role": "Google Docs Publisher",
                    "instructions": "1) Create a Google Doc titled per Article 2 final title.\n2) Paste formatted content.\n3) Insert ingested images with captions and alt text.\n4) Place the doc in the user-specified folder (or root if none).\n5) Return the Google Doc URL.",
                    "tools": [
                        {
                            "type": "NATIVE",
                            "capability": "google_docs_write",
                            "resolutionReason": "native_llm_capability",
                            "target": "google_docs",
                            "action": "write"
                        }
                    ]
                }
            },
            {
                "id": "n9",
                "type": "agentNode",
                "position": {
                    "x": 1150,
                    "y": 300
                },
                "data": {
                    "name": "Save Article 3 to Google Docs",
                    "role": "Google Docs Publisher",
                    "instructions": "1) Create a Google Doc titled per Article 3 final title.\n2) Paste formatted content.\n3) Insert ingested images with captions and alt text.\n4) Place the doc in the user-specified folder (or root if none).\n5) Return the Google Doc URL.",
                    "tools": [
                        {
                            "type": "NATIVE",
                            "capability": "google_docs_write",
                            "resolutionReason": "native_llm_capability",
                            "target": "google_docs",
                            "action": "write"
                        }
                    ]
                }
            }
        ],
        "edges": [
            {
                "id": "edge-n0-n2",
                "source": "n0",
                "target": "n2",
                "label": "On inputs confirmed"
            },
            {
                "id": "edge-n2-n3",
                "source": "n2",
                "target": "n3",
                "label": "On success"
            },
            {
                "id": "edge-n3-n4",
                "source": "n3",
                "target": "n4",
                "label": "Article 1 brief ready"
            },
            {
                "id": "edge-n3-n5",
                "source": "n3",
                "target": "n5",
                "label": "Article 2 brief ready"
            },
            {
                "id": "edge-n3-n6",
                "source": "n3",
                "target": "n6",
                "label": "Article 3 brief ready"
            },
            {
                "id": "edge-n3-n1",
                "source": "n3",
                "target": "n1",
                "label": "Image requirements identified"
            },
            {
                "id": "edge-n1-n4",
                "source": "n1",
                "target": "n4",
                "label": "Assets ingested"
            },
            {
                "id": "edge-n1-n5",
                "source": "n1",
                "target": "n5",
                "label": "Assets ingested"
            },
            {
                "id": "edge-n1-n6",
                "source": "n1",
                "target": "n6",
                "label": "Assets ingested"
            },
            {
                "id": "edge-n4-n7",
                "source": "n4",
                "target": "n7",
                "label": "On final draft"
            },
            {
                "id": "edge-n5-n8",
                "source": "n5",
                "target": "n8",
                "label": "On final draft"
            },
            {
                "id": "edge-n6-n9",
                "source": "n6",
                "target": "n9",
                "label": "On final draft"
            }
        ],
        "feasibilityNotes": {
            "isPossible": true,
            "warnings": [
                "REQUIRED_INPUT: API_CREDENTIALS may be needed for reliable Reddit access at scale; otherwise we can attempt public read-only scraping which may be rate-limited.",
                "REQUIRED_INPUT: Google account must be connected/authorized for google_docs_write to save documents.",
                "Images must be sourced from official sites and ingested via media_manager_ingest before inclusion; availability of exact card/product images on official domains may limit which cards/products can be illustrated."
            ],
            "requiredInputs": [
                {
                    "agentName": "Ingest official Sorcery TCG product/card images (durable assets)",
                    "type": "CREDENTIALS",
                    "platform": "MEDIA_MANAGER",
                    "reason": "Action 'ingest' on MEDIA_MANAGER requires an authenticated session. No credential found in Vault."
                }
            ]
        }
    }
}