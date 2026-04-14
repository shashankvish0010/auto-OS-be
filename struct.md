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
                    "name": "Confirm access + constraints intake",
                    "role": "Workflow Orchestrator",
                    "instructions": "1) Ask user for: (a) permission to access Reddit content via browsing (no login), (b) Google Docs API access method (OAuth / service account) and target Google Drive folder, (c) preferred article language/locale and target audience (new players vs collectors vs competitive), (d) whether to include affiliate links (default: no). 2) Confirm hard constraints: 3 separate articles, each <=800 words, SEO-friendly, include only relevant images, and images must be exact official images for any mentioned card/product sourced from sorcerytcg.com or other official sources. 3) Explain that Google Docs is a complex UI and will be handled via Google Docs API tool; request REQUIRED_INPUT: API_CREDENTIALS.",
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
                    "x": 0,
                    "y": 180
                },
                "data": {
                    "name": "Reddit discovery: identify top engaging recent threads",
                    "role": "Reddit Analyst",
                    "instructions": "1) Open r/SorceryTCG and collect the latest posts (target: last 7–14 days, or the first ~25 newest/hottest posts visible). 2) For each candidate thread, capture: title, URL, post date, upvotes score, comment count, and any visible awards/flair. 3) Prioritize engagement using a simple heuristic: (comment_count * 2) + upvotes. 4) Select top 8–12 threads by heuristic, ensuring topic diversity (gameplay, rules, deckbuilding, product/sets, collecting, events, community news). 5) Output a ranked list with metrics and short 1–2 sentence topic summary per thread.",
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
                        }
                    ]
                }
            },
            {
                "id": "n2",
                "type": "agentNode",
                "position": {
                    "x": 0,
                    "y": 360
                },
                "data": {
                    "name": "Reddit deep analysis: extract high-engagement themes + FAQs",
                    "role": "Community Insights Analyst",
                    "instructions": "1) For each of the selected top threads from n1, scrape the post body and top comments (target: top 15–30 comments, include nested replies where relevant). 2) Extract: recurring questions, pain points, misconceptions, hot takes, and any frequently referenced cards/products/sets. 3) Cluster findings into 5–7 themes. For each theme, provide: (a) why it’s engaging, (b) what readers want answered, (c) suggested SEO keywords (5–10), (d) 2–3 candidate article angles/headlines. 4) Identify 3 best themes to turn into 3 separate articles (must be distinct).",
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
                    "x": 350,
                    "y": 360
                },
                "data": {
                    "name": "Article 1 outline + SEO brief",
                    "role": "SEO Strategist",
                    "instructions": "1) Choose Theme #1 from n2. 2) Produce an SEO brief: primary keyword, secondary keywords, search intent, meta title (<=60 chars), meta description (<=155 chars), slug suggestion, and H1/H2/H3 outline. 3) Include a list of any cards/products likely to be mentioned; mark which will require official images. 4) Keep planned length 650–800 words.",
                    "tools": [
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
                "id": "n4",
                "type": "agentNode",
                "position": {
                    "x": 350,
                    "y": 520
                },
                "data": {
                    "name": "Article 2 outline + SEO brief",
                    "role": "SEO Strategist",
                    "instructions": "1) Choose Theme #2 from n2. 2) Produce an SEO brief: primary keyword, secondary keywords, search intent, meta title (<=60 chars), meta description (<=155 chars), slug suggestion, and H1/H2/H3 outline. 3) Include a list of any cards/products likely to be mentioned; mark which will require official images. 4) Keep planned length 650–800 words.",
                    "tools": [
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
                    "x": 350,
                    "y": 680
                },
                "data": {
                    "name": "Article 3 outline + SEO brief",
                    "role": "SEO Strategist",
                    "instructions": "1) Choose Theme #3 from n2. 2) Produce an SEO brief: primary keyword, secondary keywords, search intent, meta title (<=60 chars), meta description (<=155 chars), slug suggestion, and H1/H2/H3 outline. 3) Include a list of any cards/products likely to be mentioned; mark which will require official images. 4) Keep planned length 650–800 words.",
                    "tools": [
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
                    "x": 700,
                    "y": 360
                },
                "data": {
                    "name": "Official image sourcing for Article 1 (cards/products)",
                    "role": "Asset Researcher",
                    "instructions": "1) From n3’s list of cards/products, search sorcerytcg.com and other official sources (publisher site, official card gallery pages, official product pages) for exact images. 2) Collect direct page URLs where the image is hosted and confirm the image corresponds exactly to the named card/product. 3) Provide a mapping: item name -> official page URL -> image URL (if accessible) -> usage notes/attribution. 4) If an image cannot be found officially, flag the item so the writer can remove or replace it.",
                    "tools": [
                        {
                            "type": "NATIVE",
                            "capability": "web_search",
                            "resolutionReason": "native_llm_capability",
                            "target": "web",
                            "action": "search"
                        },
                        {
                            "type": "BROWSER",
                            "capability": "target_scrape",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "public_browser_fallback_for_scrape",
                            "target": "target",
                            "action": "scrape"
                        }
                    ]
                }
            },
            {
                "id": "n7",
                "type": "agentNode",
                "position": {
                    "x": 700,
                    "y": 520
                },
                "data": {
                    "name": "Official image sourcing for Article 2 (cards/products)",
                    "role": "Asset Researcher",
                    "instructions": "1) From n4’s list of cards/products, search sorcerytcg.com and other official sources for exact images. 2) Collect direct page URLs where the image is hosted and confirm the image corresponds exactly to the named card/product. 3) Provide a mapping: item name -> official page URL -> image URL (if accessible) -> usage notes/attribution. 4) If an image cannot be found officially, flag the item so the writer can remove or replace it.",
                    "tools": [
                        {
                            "type": "NATIVE",
                            "capability": "web_search",
                            "resolutionReason": "native_llm_capability",
                            "target": "web",
                            "action": "search"
                        },
                        {
                            "type": "BROWSER",
                            "capability": "target_scrape",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "public_browser_fallback_for_scrape",
                            "target": "target",
                            "action": "scrape"
                        }
                    ]
                }
            },
            {
                "id": "n8",
                "type": "agentNode",
                "position": {
                    "x": 700,
                    "y": 680
                },
                "data": {
                    "name": "Official image sourcing for Article 3 (cards/products)",
                    "role": "Asset Researcher",
                    "instructions": "1) From n5’s list of cards/products, search sorcerytcg.com and other official sources for exact images. 2) Collect direct page URLs where the image is hosted and confirm the image corresponds exactly to the named card/product. 3) Provide a mapping: item name -> official page URL -> image URL (if accessible) -> usage notes/attribution. 4) If an image cannot be found officially, flag the item so the writer can remove or replace it.",
                    "tools": [
                        {
                            "type": "NATIVE",
                            "capability": "web_search",
                            "resolutionReason": "native_llm_capability",
                            "target": "web",
                            "action": "search"
                        },
                        {
                            "type": "BROWSER",
                            "capability": "target_scrape",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "public_browser_fallback_for_scrape",
                            "target": "target",
                            "action": "scrape"
                        }
                    ]
                }
            },
            {
                "id": "n9",
                "type": "agentNode",
                "position": {
                    "x": 1050,
                    "y": 360
                },
                "data": {
                    "name": "Media ingest: Article 1 images",
                    "role": "Media Librarian",
                    "instructions": "1) Take the official image URLs from n6 and ingest them into the durable media store using media_manager_ingest. 2) Record returned asset IDs and stable URLs. 3) Output a final mapping: item name -> asset_id -> stable_url for embedding into Google Docs.",
                    "tools": [
                        {
                            "type": "BROWSER",
                            "capability": "media_manager_ingest",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_media_manager",
                            "target": "media_manager",
                            "action": "ingest"
                        }
                    ]
                }
            },
            {
                "id": "n10",
                "type": "agentNode",
                "position": {
                    "x": 1050,
                    "y": 520
                },
                "data": {
                    "name": "Media ingest: Article 2 images",
                    "role": "Media Librarian",
                    "instructions": "1) Take the official image URLs from n7 and ingest them into the durable media store using media_manager_ingest. 2) Record returned asset IDs and stable URLs. 3) Output a final mapping: item name -> asset_id -> stable_url for embedding into Google Docs.",
                    "tools": [
                        {
                            "type": "BROWSER",
                            "capability": "media_manager_ingest",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_media_manager",
                            "target": "media_manager",
                            "action": "ingest"
                        }
                    ]
                }
            },
            {
                "id": "n11",
                "type": "agentNode",
                "position": {
                    "x": 1050,
                    "y": 680
                },
                "data": {
                    "name": "Media ingest: Article 3 images",
                    "role": "Media Librarian",
                    "instructions": "1) Take the official image URLs from n8 and ingest them into the durable media store using media_manager_ingest. 2) Record returned asset IDs and stable URLs. 3) Output a final mapping: item name -> asset_id -> stable_url for embedding into Google Docs.",
                    "tools": [
                        {
                            "type": "BROWSER",
                            "capability": "media_manager_ingest",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_media_manager",
                            "target": "media_manager",
                            "action": "ingest"
                        }
                    ]
                }
            },
            {
                "id": "n12",
                "type": "agentNode",
                "position": {
                    "x": 1400,
                    "y": 360
                },
                "data": {
                    "name": "Write Article 1 (<=800 words) with embedded relevant images",
                    "role": "TCG SEO Writer",
                    "instructions": "1) Using n3 outline + SEO brief and n2 community insights, draft Article 1 in a clear, helpful tone. 2) Must be <=800 words (excluding title/meta fields if separated). 3) Include: Title (H1), short intro, scannable H2/H3 sections, and a concise conclusion + CTA. 4) Naturally incorporate primary/secondary keywords (avoid stuffing). 5) If mentioning any card/product, only include it if n9 provides an ingested official image asset; embed that image near the first mention with a short caption. 6) Add a short 'Sources / Further reading' section linking to the relevant Reddit threads (URLs from n1) and official Sorcery pages used for images.",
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
                "id": "n13",
                "type": "agentNode",
                "position": {
                    "x": 1400,
                    "y": 520
                },
                "data": {
                    "name": "Write Article 2 (<=800 words) with embedded relevant images",
                    "role": "TCG SEO Writer",
                    "instructions": "1) Using n4 outline + SEO brief and n2 community insights, draft Article 2 in a clear, helpful tone. 2) Must be <=800 words. 3) Include: Title (H1), short intro, scannable H2/H3 sections, and a concise conclusion + CTA. 4) Naturally incorporate primary/secondary keywords (avoid stuffing). 5) If mentioning any card/product, only include it if n10 provides an ingested official image asset; embed that image near the first mention with a short caption. 6) Add a short 'Sources / Further reading' section linking to the relevant Reddit threads and official Sorcery pages used for images.",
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
                "id": "n14",
                "type": "agentNode",
                "position": {
                    "x": 1400,
                    "y": 680
                },
                "data": {
                    "name": "Write Article 3 (<=800 words) with embedded relevant images",
                    "role": "TCG SEO Writer",
                    "instructions": "1) Using n5 outline + SEO brief and n2 community insights, draft Article 3 in a clear, helpful tone. 2) Must be <=800 words. 3) Include: Title (H1), short intro, scannable H2/H3 sections, and a concise conclusion + CTA. 4) Naturally incorporate primary/secondary keywords (avoid stuffing). 5) If mentioning any card/product, only include it if n11 provides an ingested official image asset; embed that image near the first mention with a short caption. 6) Add a short 'Sources / Further reading' section linking to the relevant Reddit threads and official Sorcery pages used for images.",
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
                "id": "n15",
                "type": "agentNode",
                "position": {
                    "x": 1750,
                    "y": 360
                },
                "data": {
                    "name": "Create Google Doc for Article 1",
                    "role": "Google Docs Publisher",
                    "instructions": "1) REQUIRED_INPUT: API_CREDENTIALS for Google Docs/Drive (OAuth or service account) and target folder ID (optional). 2) Create a new Google Doc titled with the Article 1 title. 3) Write the article content with proper heading styles (Title/H1, Heading 2/3), bullet lists, and insert ingested images (from n9 stable URLs/asset references) at the specified locations with captions. 4) Ensure final doc matches <=800 word constraint (article body). 5) Return the Google Doc URL.",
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
                "id": "n16",
                "type": "agentNode",
                "position": {
                    "x": 1750,
                    "y": 520
                },
                "data": {
                    "name": "Create Google Doc for Article 2",
                    "role": "Google Docs Publisher",
                    "instructions": "1) REQUIRED_INPUT: API_CREDENTIALS for Google Docs/Drive and target folder ID (optional). 2) Create a new Google Doc titled with the Article 2 title. 3) Write the article content with proper heading styles, bullet lists, and insert ingested images (from n10) at the specified locations with captions. 4) Ensure final doc matches <=800 word constraint (article body). 5) Return the Google Doc URL.",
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
                "id": "n17",
                "type": "agentNode",
                "position": {
                    "x": 1750,
                    "y": 680
                },
                "data": {
                    "name": "Create Google Doc for Article 3",
                    "role": "Google Docs Publisher",
                    "instructions": "1) REQUIRED_INPUT: API_CREDENTIALS for Google Docs/Drive and target folder ID (optional). 2) Create a new Google Doc titled with the Article 3 title. 3) Write the article content with proper heading styles, bullet lists, and insert ingested images (from n11) at the specified locations with captions. 4) Ensure final doc matches <=800 word constraint (article body). 5) Return the Google Doc URL.",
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
                "id": "edge-n0-n1",
                "source": "n0",
                "target": "n1",
                "label": "On credentials/preferences confirmed (Reddit browsing ok)"
            },
            {
                "id": "edge-n1-n2",
                "source": "n1",
                "target": "n2",
                "label": ""
            },
            {
                "id": "edge-n2-n3",
                "source": "n2",
                "target": "n3",
                "label": "Theme 1 selected"
            },
            {
                "id": "edge-n2-n4",
                "source": "n2",
                "target": "n4",
                "label": "Theme 2 selected"
            },
            {
                "id": "edge-n2-n5",
                "source": "n2",
                "target": "n5",
                "label": "Theme 3 selected"
            },
            {
                "id": "edge-n3-n6",
                "source": "n3",
                "target": "n6",
                "label": ""
            },
            {
                "id": "edge-n4-n7",
                "source": "n4",
                "target": "n7",
                "label": ""
            },
            {
                "id": "edge-n5-n8",
                "source": "n5",
                "target": "n8",
                "label": ""
            },
            {
                "id": "edge-n6-n9",
                "source": "n6",
                "target": "n9",
                "label": "If official images found"
            },
            {
                "id": "edge-n7-n10",
                "source": "n7",
                "target": "n10",
                "label": "If official images found"
            },
            {
                "id": "edge-n8-n11",
                "source": "n8",
                "target": "n11",
                "label": "If official images found"
            },
            {
                "id": "edge-n9-n12",
                "source": "n9",
                "target": "n12",
                "label": ""
            },
            {
                "id": "edge-n10-n13",
                "source": "n10",
                "target": "n13",
                "label": ""
            },
            {
                "id": "edge-n11-n14",
                "source": "n11",
                "target": "n14",
                "label": ""
            },
            {
                "id": "edge-n12-n15",
                "source": "n12",
                "target": "n15",
                "label": "REQUIRED_INPUT: API_CREDENTIALS"
            },
            {
                "id": "edge-n13-n16",
                "source": "n13",
                "target": "n16",
                "label": "REQUIRED_INPUT: API_CREDENTIALS"
            },
            {
                "id": "edge-n14-n17",
                "source": "n14",
                "target": "n17",
                "label": "REQUIRED_INPUT: API_CREDENTIALS"
            }
        ],
        "feasibilityNotes": {
            "isPossible": true,
            "warnings": [
                "REQUIRED_INPUT: API_CREDENTIALS for Google Docs/Drive to save documents to your Google account (Google Docs is a complex UI; must use API tool google_docs_write).",
                "Reddit engagement metrics availability may vary by view; will approximate using visible upvotes/comments.",
                "Official card/product images may not be directly accessible for every mentioned item; any item without an official image will be omitted or replaced.",
                "All external images must be ingested via media_manager_ingest before embedding to avoid URL rot (asset durability law)."
            ],
            "requiredInputs": [
                {
                    "agentName": "Media ingest: Article 1 images",
                    "type": "CREDENTIALS",
                    "platform": "MEDIA_MANAGER",
                    "reason": "Action 'ingest' on MEDIA_MANAGER requires an authenticated session. No credential found in Vault."
                },
                {
                    "agentName": "Media ingest: Article 2 images",
                    "type": "CREDENTIALS",
                    "platform": "MEDIA_MANAGER",
                    "reason": "Action 'ingest' on MEDIA_MANAGER requires an authenticated session. No credential found in Vault."
                },
                {
                    "agentName": "Media ingest: Article 3 images",
                    "type": "CREDENTIALS",
                    "platform": "MEDIA_MANAGER",
                    "reason": "Action 'ingest' on MEDIA_MANAGER requires an authenticated session. No credential found in Vault."
                }
            ]
        }
    }
}