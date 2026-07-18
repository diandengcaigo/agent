/**
 * @agenthub/sdk — Type-safe SDK for building AgentHub agents & tools.
 *
 * @example
 * ```ts
 * import { defineTool, defineAgent, createTestHarness } from "@agenthub/sdk";
 * import { z } from "zod";
 *
 * const greet = defineTool(
 *   "greet",
 *   "Greet someone by name",
 *   z.object({ name: z.string() }),
 *   async ({ name }) => `Hello, ${name}!`,
 * );
 *
 * const agent = defineAgent({
 *   name: "greeter",
 *   description: "A friendly greeter",
 *   systemPrompt: "You greet users warmly.",
 *   tools: [greet],
 * });
 *
 * const harness = createTestHarness(agent);
 * const result = await harness.run("Say hi to Alice");
 * console.log(result.output);
 * ```
 */
export { defineTool } from "./tool.js";
export type { ToolContext, ToolDef } from "./tool.js";
export { defineAgent } from "./agent.js";
export type { AgentConfig, AgentDefinition, CreateAgentArgs } from "./agent.js";
export { createTestHarness } from "./test-harness.js";
export type { HarnessResult, HarnessMessage, HarnessToolCall } from "./test-harness.js";
//# sourceMappingURL=index.d.ts.map