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
export function defineTool(name, description, schema, handler) {
    const jsonSchema = schema.toJSONSchema
        ? schema.toJSONSchema()
        : {};
    return {
        name,
        description,
        schema,
        jsonSchema,
        handler,
    };
}
//# sourceMappingURL=tool.js.map