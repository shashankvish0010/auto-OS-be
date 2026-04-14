import { Stagehand } from "@browserbasehq/stagehand";
import { ChatOpenAI } from "@langchain/openai";
import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { DynamicTool } from "@langchain/core/tools";
import { HumanMessage } from "@langchain/core/messages";
import * as dotenv from "dotenv";

dotenv.config();

async function testBrowserTool() {
    console.log("Initializing Stagehand...");
    const stagehand = new Stagehand({
        env: "LOCAL", // Test locally first if possible, or use Browserbase
        model: { modelName: "gpt-5.2", apiKey: process.env.OPENAI_API_KEY },
    });

    await stagehand.init();

    const navigateTool = new DynamicTool({
        name: "navigate",
        description: "Navigate to a URL",
        func: async (url: string) => {
            console.log(`Navigating to ${url}...`);
            await stagehand.page.goto(url);
            return `Successfully navigated to ${url}`;
        }
    });

    const actTool = new DynamicTool({
        name: "act",
        description: "Perform an action on the page",
        func: async (action: string) => {
            console.log(`Acting: ${action}...`);
            const result = await stagehand.page.act(action);
            return JSON.stringify(result);
        }
    });

    const llm = new ChatOpenAI({ modelName: "gpt-5.2", temperature: 0 });

    const agent = createReactAgent({
        llm,
        tools: [navigateTool, actTool],
    });

    console.log("Invoking agent...");
    const result = await agent.invoke({
        messages: [new HumanMessage("Go to google.com and search for 'openai'")]
    });

    console.log("Agent Result:", result.messages[result.messages.length - 1].content);
    await stagehand.close();
}

testBrowserTool().catch(console.error);
