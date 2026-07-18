# @agenthub/sdk

Type-safe SDK for building AgentHub agents and tools.

## Installation

```bash
pnpm add @agenthub/sdk
# or
npm install @agenthub/sdk
# or
yarn add @agenthub/sdk
```

## Quick Start

### Define a Tool

```ts
import { defineTool } from "@agenthub/sdk";
import { z } from "zod";

const greet = defineTool(
  "greet",
  "Greet someone by name",
  z.object({ name: z.string() }),
  async ({ name }) => `Hello, ${name}!`,
);

// Use it
const result = await greet.handler({ name: "Alice" }, { sessionId: "demo" });
console.log(result); // "Hello, Alice!"
```

### Define an Agent

```ts
import { defineAgent, defineTool } from "@agenthub/sdk";
import { z } from "zod";

const search = defineTool(
  "search",
  "Search the knowledge base",
  z.object({ query: z.string() }),
  async ({ query }) => `Results for: ${query}`,
);

const assistant = defineAgent({
  name: "assistant",
  description: "A helpful assistant",
  systemPrompt: "You are a helpful assistant with search capabilities.",
  tools: [search],
});

// Convert to backend-compatible args
const args = assistant.toCreateAgentArgs();
console.log(args.tools[0].name); // "search"
```

### Test with the Harness

```ts
import { createTestHarness } from "@agenthub/sdk";

const harness = createTestHarness(assistant);
const result = await harness.run("Search for TypeScript");

console.log(result.output);
// [Mock Agent: assistant]
// Received input: "Search for TypeScript"
// Called 1 tool(s): search

console.log(result.toolCalls[0].result);
// "Results for: TypeScript"
```

## API Reference

### `defineTool<Input, Output>(name, description, schema, handler)`

Creates a typed tool definition with automatic JSON Schema generation.

| Parameter     | Type                                              | Description                    |
|---------------|---------------------------------------------------|--------------------------------|
| `name`        | `string`                                          | Tool identifier                |
| `description` | `string`                                          | Human-readable description     |
| `schema`      | `z.ZodType<Input>`                                | Zod schema for input validation |
| `handler`     | `(input: Input, ctx: ToolContext) => Promise<Output>` | Async handler function    |

Returns a `ToolDef<Input, Output>`.

### `defineAgent(config)`

Creates a reusable agent definition with typed tools.

| Config Field   | Type        | Description                     |
|----------------|-------------|----------------------------------|
| `name`         | `string`    | Agent identifier                 |
| `description`  | `string`    | Human-readable description       |
| `systemPrompt` | `string`    | System prompt for the LLM        |
| `tools`        | `ToolDef[]` | List of tool definitions         |
| `model?`       | `string`    | Optional model identifier        |

Returns an `AgentDefinition` with a `toCreateAgentArgs()` method.

### `createTestHarness(agent)`

Creates a lightweight test harness for simulating agent execution without an LLM.

| Method                        | Description                        |
|-------------------------------|------------------------------------|
| `run(input: string)`          | Simulates agent execution          |

Returns `Promise<HarnessResult>` with `messages`, `toolCalls`, `output`, and `tokenEstimate`.

## Types

| Export               | Description                                    |
|----------------------|------------------------------------------------|
| `ToolDef<I, O>`      | Validated tool definition                      |
| `ToolContext`        | Execution context passed to tool handlers      |
| `AgentConfig`        | Configuration for `defineAgent`                |
| `AgentDefinition`    | Resolved agent with `toCreateAgentArgs()`      |
| `CreateAgentArgs`    | Argument shape for backend runtime             |
| `HarnessResult`      | Result from test harness simulation            |
| `HarnessMessage`     | A message in the harness conversation          |
| `HarnessToolCall`    | A tool call recorded during simulation         |

## Development

```bash
# Build
pnpm build

# Type-check
pnpm typecheck

# Test
pnpm test

# Watch mode
pnpm test:watch
```

## License

AGPL-3.0-only
