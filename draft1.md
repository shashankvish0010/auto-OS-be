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
                    "name": "Reddit Topic Discovery (r/SorceryTCG)",
                    "role": "Reddit Analyst",
                    "instructions": "Use browser fallback to open https://www.reddit.com/r/SorceryTCG/. Collect the latest ~25 posts (sort by New) and the top ~25 posts (sort by Hot). For each post, capture: title, post URL, upvotes, comment count, post type (question/news/decklist/rules/collection), and a 1–2 sentence summary. Then open the top 10 posts by engagement (use a simple engagement score = upvotes + 2*comment_count when visible; if upvotes hidden, use comment_count as proxy). For each of those 10, skim the top-level comments and extract: recurring questions, controversies, pain points, and phrases people repeat. Output: (1) ranked list of 8–12 high-engagement topics with evidence links, (2) a keyword/phrase bank (20–40 phrases) taken from titles/comments, (3) 3 recommended article angles mapped to the topics.",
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
                    "y": -150
                },
                "data": {
                    "name": "Article 1 Outline + SEO Brief",
                    "role": "SEO Strategist",
                    "instructions": "Using the ranked topics and keyword bank from n1, select the single best topic for Article 1 based on: high engagement, evergreen search intent, and ability to cite official sources. Produce an SEO brief: target keyword, 4–6 secondary keywords, search intent, suggested title (<=60 chars), meta description (<=155 chars), H1/H2/H3 outline, internal anchor suggestions (to other 2 articles), and image needs list (cards/products mentioned).",
                    "tools": [
                        {
                            "type": "NATIVE",
                            "capability": "text_analyze",
                            "resolutionReason": "native_llm_capability",
                            "target": "text",
                            "action": "analyze"
                        },
                        {
                            "type": "NATIVE",
                            "capability": "write",
                            "resolutionReason": "native_llm_capability",
                            "target": "unknown",
                            "action": "write"
                        }
                    ]
                }
            },
            {
                "id": "n3",
                "type": "agentNode",
                "position": {
                    "x": 350,
                    "y": 0
                },
                "data": {
                    "name": "Article 2 Outline + SEO Brief",
                    "role": "SEO Strategist",
                    "instructions": "Using outputs from n1, select the best distinct topic for Article 2 (must not overlap substantially with Article 1). Produce the same SEO brief components: target keyword, secondary keywords, intent, title, meta description, outline, internal anchors, and image needs list.",
                    "tools": [
                        {
                            "type": "NATIVE",
                            "capability": "text_analyze",
                            "resolutionReason": "native_llm_capability",
                            "target": "text",
                            "action": "analyze"
                        },
                        {
                            "type": "NATIVE",
                            "capability": "write",
                            "resolutionReason": "native_llm_capability",
                            "target": "unknown",
                            "action": "write"
                        }
                    ]
                }
            },
            {
                "id": "n4",
                "type": "agentNode",
                "position": {
                    "x": 350,
                    "y": 150
                },
                "data": {
                    "name": "Article 3 Outline + SEO Brief",
                    "role": "SEO Strategist",
                    "instructions": "Using outputs from n1, select the best distinct topic for Article 3 (must not overlap substantially with Articles 1–2). Produce the same SEO brief components: target keyword, secondary keywords, intent, title, meta description, outline, internal anchors, and image needs list.",
                    "tools": [
                        {
                            "type": "NATIVE",
                            "capability": "text_analyze",
                            "resolutionReason": "native_llm_capability",
                            "target": "text",
                            "action": "analyze"
                        },
                        {
                            "type": "NATIVE",
                            "capability": "write",
                            "resolutionReason": "native_llm_capability",
                            "target": "unknown",
                            "action": "write"
                        }
                    ]
                }
            },
            {
                "id": "n5",
                "type": "agentNode",
                "position": {
                    "x": 700,
                    "y": -150
                },
                "data": {
                    "name": "Official Image Sourcing for Article 1",
                    "role": "Official Source Researcher",
                    "instructions": "From the image needs list in n2, locate exact official images for any mentioned cards/products. Prefer sorcerytcg.com. If not available there, use other official sources (publisher/official store pages) that host the exact product/card image. For each image: capture the direct page URL, image URL (or best-available official embed), image alt text suggestion, and usage note (where to place in article).",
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
                            "capability": "target_skim",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "public_browser_fallback_for_skim",
                            "target": "target",
                            "action": "skim"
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
                "id": "n6",
                "type": "agentNode",
                "position": {
                    "x": 700,
                    "y": 0
                },
                "data": {
                    "name": "Official Image Sourcing for Article 2",
                    "role": "Official Source Researcher",
                    "instructions": "From the image needs list in n3, locate exact official images for any mentioned cards/products using sorcerytcg.com first, then other official sources. Provide page URL, image URL, alt text, and placement note.",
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
                            "capability": "target_skim",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "public_browser_fallback_for_skim",
                            "target": "target",
                            "action": "skim"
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
                    "y": 150
                },
                "data": {
                    "name": "Official Image Sourcing for Article 3",
                    "role": "Official Source Researcher",
                    "instructions": "From the image needs list in n4, locate exact official images for any mentioned cards/products using sorcerytcg.com first, then other official sources. Provide page URL, image URL, alt text, and placement note.",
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
                            "capability": "target_skim",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "public_browser_fallback_for_skim",
                            "target": "target",
                            "action": "skim"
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
                    "x": 1050,
                    "y": -150
                },
                "data": {
                    "name": "Write Article 1 (<=800 words)",
                    "role": "SEO Writer",
                    "instructions": "Write Article 1 using the SEO brief from n2 and the official image info from n5. Requirements: max 800 words; clear intro; scannable headings; include target keyword in H1 and early in intro; include 1–2 internal links as plain-text suggestions to Articles 2–3; include a short FAQ section (2–4 Qs) derived from Reddit comment pain points; include image placeholders with markdown-like notation: [Image: alt text | Source: URL]. Ensure claims are accurate and avoid speculation; cite official sources when referencing products/cards (link to official page).",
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
                            "capability": "text_analyze",
                            "resolutionReason": "native_llm_capability",
                            "target": "text",
                            "action": "analyze"
                        }
                    ]
                }
            },
            {
                "id": "n9",
                "type": "agentNode",
                "position": {
                    "x": 1050,
                    "y": 0
                },
                "data": {
                    "name": "Write Article 2 (<=800 words)",
                    "role": "SEO Writer",
                    "instructions": "Write Article 2 using the SEO brief from n3 and official image info from n6. Same requirements as n8: max 800 words; SEO placement; headings; internal link suggestions; short FAQ based on Reddit; image placeholders with official sources; cite official pages for any card/product mentioned.",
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
                            "capability": "text_analyze",
                            "resolutionReason": "native_llm_capability",
                            "target": "text",
                            "action": "analyze"
                        }
                    ]
                }
            },
            {
                "id": "n10",
                "type": "agentNode",
                "position": {
                    "x": 1050,
                    "y": 150
                },
                "data": {
                    "name": "Write Article 3 (<=800 words)",
                    "role": "SEO Writer",
                    "instructions": "Write Article 3 using the SEO brief from n4 and official image info from n7. Same requirements as n8/n9: max 800 words; SEO placement; headings; internal link suggestions; short FAQ based on Reddit; image placeholders with official sources; cite official pages for any card/product mentioned.",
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
                            "capability": "text_analyze",
                            "resolutionReason": "native_llm_capability",
                            "target": "text",
                            "action": "analyze"
                        }
                    ]
                }
            },
            {
                "id": "n11",
                "type": "agentNode",
                "position": {
                    "x": 1400,
                    "y": -150
                },
                "data": {
                    "name": "Google Docs Save: Article 1",
                    "role": "Google Workspace Publisher",
                    "instructions": "Create a new Google Doc in the user's Google account titled with Article 1 SEO title. Paste the final formatted article content. Insert images using the official source URLs (if Google Docs supports insert-by-URL; otherwise insert as linked references beneath the relevant section). Ensure headings use Google Docs heading styles (Title, Heading 1/2/3). Share settings: keep private to the user unless instructed otherwise. Return the Google Doc URL.",
                    "tools": [
                        {
                            "type": "BROWSER",
                            "capability": "google_docs_target_perform",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_google_docs_target",
                            "target": "google_docs_target",
                            "action": "perform"
                        },
                        {
                            "type": "BROWSER",
                            "capability": "browser_target_perform",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_browser_target",
                            "target": "browser_target",
                            "action": "perform"
                        }
                    ]
                }
            },
            {
                "id": "n12",
                "type": "agentNode",
                "position": {
                    "x": 1400,
                    "y": 0
                },
                "data": {
                    "name": "Google Docs Save: Article 2",
                    "role": "Google Workspace Publisher",
                    "instructions": "Create a new Google Doc titled with Article 2 SEO title. Paste formatted content, apply heading styles, insert official images or add linked references, keep doc private, and return the Doc URL.",
                    "tools": [
                        {
                            "type": "BROWSER",
                            "capability": "google_docs_target_perform",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_google_docs_target",
                            "target": "google_docs_target",
                            "action": "perform"
                        },
                        {
                            "type": "BROWSER",
                            "capability": "browser_target_perform",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_browser_target",
                            "target": "browser_target",
                            "action": "perform"
                        }
                    ]
                }
            },
            {
                "id": "n13",
                "type": "agentNode",
                "position": {
                    "x": 1400,
                    "y": 150
                },
                "data": {
                    "name": "Google Docs Save: Article 3",
                    "role": "Google Workspace Publisher",
                    "instructions": "Create a new Google Doc titled with Article 3 SEO title. Paste formatted content, apply heading styles, insert official images or add linked references, keep doc private, and return the Doc URL.",
                    "tools": [
                        {
                            "type": "BROWSER",
                            "capability": "google_docs_target_perform",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_google_docs_target",
                            "target": "google_docs_target",
                            "action": "perform"
                        },
                        {
                            "type": "BROWSER",
                            "capability": "browser_target_perform",
                            "toolId": "dc01cbb5-3410-4856-8ab2-f922ea2acc99",
                            "resolutionReason": "autonomous_browser_fallback_for_browser_target",
                            "target": "browser_target",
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
                "id": "edge-n1-n3",
                "source": "n1",
                "target": "n3",
                "label": "On success"
            },
            {
                "id": "edge-n1-n4",
                "source": "n1",
                "target": "n4",
                "label": "On success"
            },
            {
                "id": "edge-n2-n5",
                "source": "n2",
                "target": "n5",
                "label": "On success"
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
                "label": "On success"
            },
            {
                "id": "edge-n7-n10",
                "source": "n7",
                "target": "n10",
                "label": "On success"
            },
            {
                "id": "edge-n8-n11",
                "source": "n8",
                "target": "n11",
                "label": "On success"
            },
            {
                "id": "edge-n9-n12",
                "source": "n9",
                "target": "n12",
                "label": "On success"
            },
            {
                "id": "edge-n10-n13",
                "source": "n10",
                "target": "n13",
                "label": "On success"
            }
        ],
        "feasibilityNotes": {
            "isPossible": true,
            "warnings": [
                "Reddit may rate-limit or hide vote counts; engagement scoring may need to rely on comment counts and qualitative signals.",
                "Exact card/product images may not be directly accessible on sorcerytcg.com for every mention; articles should avoid naming items unless an official image source is found.",
                "Saving to Google Docs requires interactive login via browser; user may need to complete 2FA/consent during the run.",
                "Google Docs may not support inserting images directly from some URLs; fallback is to include linked image references or upload if permitted during the session."
            ],
            "requiredInputs": [
                {
                    "agentName": "Google Docs Save: Article 1",
                    "type": "CREDENTIALS",
                    "platform": "GOOGLE_DOCS_TARGET",
                    "reason": "Action 'perform' on GOOGLE_DOCS_TARGET requires an authenticated session. No credential found in Vault."
                },
                {
                    "agentName": "Google Docs Save: Article 1",
                    "type": "CREDENTIALS",
                    "platform": "BROWSER_TARGET",
                    "reason": "Action 'perform' on BROWSER_TARGET requires an authenticated session. No credential found in Vault."
                },
                {
                    "agentName": "Google Docs Save: Article 2",
                    "type": "CREDENTIALS",
                    "platform": "GOOGLE_DOCS_TARGET",
                    "reason": "Action 'perform' on GOOGLE_DOCS_TARGET requires an authenticated session. No credential found in Vault."
                },
                {
                    "agentName": "Google Docs Save: Article 2",
                    "type": "CREDENTIALS",
                    "platform": "BROWSER_TARGET",
                    "reason": "Action 'perform' on BROWSER_TARGET requires an authenticated session. No credential found in Vault."
                },
                {
                    "agentName": "Google Docs Save: Article 3",
                    "type": "CREDENTIALS",
                    "platform": "GOOGLE_DOCS_TARGET",
                    "reason": "Action 'perform' on GOOGLE_DOCS_TARGET requires an authenticated session. No credential found in Vault."
                },
                {
                    "agentName": "Google Docs Save: Article 3",
                    "type": "CREDENTIALS",
                    "platform": "BROWSER_TARGET",
                    "reason": "Action 'perform' on BROWSER_TARGET requires an authenticated session. No credential found in Vault."
                }
            ]
        }
    }
}