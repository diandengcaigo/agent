import type { AgentDefinition } from "./agent.js";
import type { ToolContext, ToolDef } from "./tool.js";

// ─── Type Definitions ────────────────────────────────────────

/**
 * Result from a single test-harness invocation.
 */
export interface HarnessResult {
  /** Messages exchanged during the simulated run. */
  messages: HarnessMessage[];
  /** Tool calls that were made by the agent. */
  toolCalls: HarnessToolCall[];
  /** The final textual output of the simulated agent. */
  output: string;
  /** Rough token estimate for the synthetic run. */
  tokenEstimate: number;
}

export interface HarnessMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
}

export interface HarnessToolCall {
  name: string;
  arguments: Record<string, unknown>;
  result: unknown;
}

// ─── createTestHarness ────────────────────────────────────────

/**
 * Create a lightweight test harness that simulates agent execution
 * *without* starting a full AgentHub stack.
 *
 * The harness runs the agent's system prompt alongside the provided
 * user input through a **mock** adapter. Instead of calling an LLM it
 * uses a deterministic "echo" strategy so that tests can verify
 * tool registration, schema validation, and message flow.
 *
 * @example
 * ```ts
 * const harness = createTestHarness(myAgent);
 * const result = await harness.run("What is 2 + 2?");
 *
 * expect(result.messages[0].role).toBe("system");
 * expect(result.messages[1].role).toBe("user");
 * expect(result.tokenEstimate).toBeGreaterThan(0);
 * ```
 */
export function createTestHarness(agent: AgentDefinition) {
  return {
    agent,

    async run(input: string): Promise<HarnessResult> {
      const messages: HarnessMessage[] = [
        { role: "system", content: agent.systemPrompt },
        { role: "user", content: input },
      ];

      const toolCalls: HarnessToolCall[] = [];
      const ctx: ToolContext = {
        sessionId: "test-harness-session",
      };

      // Simulate a deterministic invocation for each registered tool
      // to validate schemas without an LLM dependency.
      for (const tool of agent.tools) {
        // Build a mock input from the schema's known shape.
        // For object schemas we use the user's input as a fallback.
        const mockInput = extractMockInput(tool, input);
        const parseResult = tool.schema.safeParse(mockInput);

        if (parseResult.success) {
          const result = await tool.handler(parseResult.data, ctx);
          toolCalls.push({
            name: tool.name,
            arguments: mockInput as Record<string, unknown>,
            result,
          });
          messages.push({
            role: "tool",
            content: JSON.stringify(result),
          });
        }
      }

      // Build a synthetic "assistant" reply.
      const output = buildSyntheticReply(agent, input, toolCalls);
      messages.push({ role: "assistant", content: output });

      // Rough token estimate: ~4 characters per token
      const totalChars = messages.reduce(
        (sum, m) => sum + m.content.length,
        0,
      );
      const tokenEstimate = Math.ceil(totalChars / 4);

      return { messages, toolCalls, output, tokenEstimate };
    },
  };
}

// ─── Helpers ──────────────────────────────────────────────────

function extractMockInput(
  tool: ToolDef,
  userInput: string,
): unknown {
  // Best-effort: if the schema describes an object, populate
  // each property with a sensible default so the test at least
  // exercises the handler.
  try {
    // Infer shape keys via safeParse with a generous fallback
    const mock: Record<string, unknown> = {};

    // Try to introspect by parsing a deliberately empty input and
    // reading error paths; if that fails, fall back to the raw input.
    const emptyResult = tool.schema.safeParse({});
    if (!emptyResult.success) {
      const issues = emptyResult.error?.issues ?? [];
      for (const issue of issues) {
        const key =
          issue.path?.[0] ?? (issue as any).keys?.[0] ?? undefined;
        if (typeof key === "string" && !(key in mock)) {
          mock[key] = userInput;
        }
      }
    }

    // If inspection yielded nothing, use the user input as a single string field.
    if (Object.keys(mock).length === 0) {
      mock["input"] = userInput;
    }

    const parsed = tool.schema.safeParse(mock);
    if (parsed.success) return parsed.data;
  } catch {
    // fall through
  }
  return { input: userInput };
}

function buildSyntheticReply(
  agent: AgentDefinition,
  input: string,
  toolCalls: HarnessToolCall[],
): string {
  const parts: string[] = [];

  parts.push(`[Mock Agent: ${agent.name}]`);
  parts.push(`Received input: "${input}"`);

  if (toolCalls.length > 0) {
    parts.push(
      `Called ${toolCalls.length} tool(s): ${toolCalls.map((t) => t.name).join(", ")}`,
    );
  } else {
    parts.push("No tools were triggered.");
  }

  return parts.join("\n");
}
