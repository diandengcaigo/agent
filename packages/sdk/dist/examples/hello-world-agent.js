import { defineAgent, defineTool, createTestHarness } from "@agenthub/sdk";
import { z } from "zod";
// ─── Tools ───────────────────────────────────────────────────
const greetTool = defineTool("greet", "Greet someone by name", z.object({ name: z.string() }), async ({ name }) => `Hello, ${name}!`);
const farewellTool = defineTool("farewell", "Say goodbye to someone", z.object({ name: z.string() }), async ({ name }) => `Goodbye, ${name}!`);
// ─── Agent ───────────────────────────────────────────────────
export const greeterAgent = defineAgent({
    name: "greeter",
    description: "A friendly greeter bot",
    systemPrompt: "You are a friendly greeter. Always greet the user warmly.",
    tools: [greetTool, farewellTool],
});
// ─── Self-test when run directly ─────────────────────────────
// Run with: tsx src/examples/hello-world-agent.ts
const harness = createTestHarness(greeterAgent);
const result = await harness.run("Say hi to Alice");
console.log(result.output);
// → [Mock Agent: greeter]
//   Received input: "Say hi to Alice"
//   Called 2 tool(s): greet, farewell
//# sourceMappingURL=hello-world-agent.js.map