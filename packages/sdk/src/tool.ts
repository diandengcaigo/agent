import { z } from "zod";

// ─── Type Definitions ────────────────────────────────────────

/**
 * Execution context passed to every tool handler.
 * Carries session metadata, cancellation signals, and auxiliary services.
 */
export interface ToolContext {
  /** Unique identifier for the current conversation or invocation. */
  sessionId: string;
  /** Arbitrary metadata bag for runtime-provided values. */
  [key: string]: unknown;
}

/**
 * A validated & registered tool definition compatible with the
 * AgentHub ToolRegistry contract.
 */
export interface ToolDef<TInput = unknown, TOutput = unknown> {
  name: string;
  description: string;
  /** Zod schema for input validation – provides both runtime parsing and TS inference. */
  schema: z.ZodType<TInput>;
  /** JSON Schema representation auto-derived from `schema`. */
  jsonSchema: Record<string, unknown>;
  handler: (input: TInput, ctx: ToolContext) => Promise<TOutput>;
}

// ─── defineTool ───────────────────────────────────────────────

/**
 * Declare a typed tool with automatic JSON Schema generation.
 *
 * @example
 * ```ts
 * const greet = defineTool(
 *   "greet",
 *   "Greet someone by name",
 *   z.object({ name: z.string() }),
 *   async ({ name }) => `Hello, ${name}!`,
 * );
 *
 * greet.name        // "greet"
 * greet.schema      // ZodObject<{ name: ZodString }>
 * greet.jsonSchema  // { type: "object", properties: { name: { type: "string" } }, required: ["name"] }
 * ```
 */
export function defineTool<TInput, TOutput>(
  name: string,
  description: string,
  schema: z.ZodType<TInput>,
  handler: (input: TInput, ctx: ToolContext) => Promise<TOutput>,
): ToolDef<TInput, TOutput> {
  const jsonSchema = schema.toJSONSchema
    ? (schema.toJSONSchema() as Record<string, unknown>)
    : {};

  return {
    name,
    description,
    schema,
    jsonSchema,
    handler,
  };
}
