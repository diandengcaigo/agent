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
export function defineAgent(config) {
    return {
        name: config.name,
        description: config.description,
        systemPrompt: config.systemPrompt,
        tools: config.tools,
        model: config.model,
        toCreateAgentArgs() {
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
//# sourceMappingURL=agent.js.map