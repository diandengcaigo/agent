import { defineTool } from "@agenthub/sdk";
import { z } from "zod";
/**
 * A simple "echo" tool that returns whatever input it receives.
 *
 * This example demonstrates the minimum structure needed to define
 * a valid AgentHub tool with input validation via Zod.
 */
export const echoTool = defineTool("echo", "Echoes back the provided message", z.object({
    message: z.string().describe("The message to echo"),
}), async ({ message }) => `Echo: ${message}`);
// ─── Self-test when run directly ─────────────────────────────
// Run with: tsx src/examples/hello-world-tool.ts
const result = await echoTool.handler({ message: "Hello, world!" }, {
    sessionId: "demo",
});
console.log(result);
// → "Echo: Hello, world!"
//# sourceMappingURL=hello-world-tool.js.map