import type { AgentDefinition } from "./agent.js";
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
export declare function createTestHarness(agent: AgentDefinition): {
    agent: AgentDefinition;
    run(input: string): Promise<HarnessResult>;
};
//# sourceMappingURL=test-harness.d.ts.map