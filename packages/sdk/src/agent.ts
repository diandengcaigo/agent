import type { ToolDef } from "./tool.js";

// ─── Type Definitions ────────────────────────────────────────

/**
 * Configuration for defining an AI agent via the SDK.
 */
export interface AgentConfig {
  name: string;
  description: string;
  systemPrompt: string;
  tools: ToolDef<any, any>[];
  /**
   * Optional model identifier. When omitted the runtime should
   * fall back to its default model.
   */
  model?: string;
}

/**
 * A fully-defined agent that can be executed by an AgentHub runtime.
 */
export interface AgentDefinition {
  name: string;
  description: string;
  systemPrompt: string;
  tools: ToolDef<any, any>[];
  model?: string;

  /**
   * Convert this agent into the argument shape expected by
   * `AgentService.createCustomAgent`.
   */
  toCreateAgentArgs(): CreateAgentArgs;
}

/**
 * Argument shape for `AgentService.createCustomAgent`.
 * This interface defines the contract between the SDK and the
 * AgentHub backend runtime.
 */
export interface CreateAgentArgs {
  name: string;
  description: string;
  systemPrompt: string;
  tools: Array<{
    name: string;
    description: string;
    jsonSchema: Record<string, unknown>;
  }>;
  model?: string;
}

// ─── defineAgent ──────────────────────────────────────────────

/**
 * Define a reusable AI agent with typed tools and system prompt.
 *
 * @example
 * ```ts
 * const assistant = defineAgent({
 *   name: "assistant",
 *   description: "A helpful assistant",
 *   systemPrompt: "You are a helpful assistant.",
 *   tools: [calculator, search],
 * });
 *
 * const args = assistant.toCreateAgentArgs();
 * // args.tools[0].name === "calculator"
 * ```
 */
export function defineAgent(config: AgentConfig): AgentDefinition {
  return {
    name: config.name,
    description: config.description,
    systemPrompt: config.systemPrompt,
    tools: config.tools,
    model: config.model,

    toCreateAgentArgs(): CreateAgentArgs {
      return {
        name: config.name,
        description: config.description,
        systemPrompt: config.systemPrompt,
        tools: config.tools.map((t) => ({
          name: t.name,
          description: t.description,
          jsonSchema: t.jsonSchema,
        })),
        model: config.model,
      };
    },
  };
}
