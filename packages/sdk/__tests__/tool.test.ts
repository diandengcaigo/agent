import { describe, it, expect } from "vitest";
import { defineTool } from "../src/index.js";
import { z } from "zod";

describe("defineTool", () => {
  it("creates a tool with the given name and description", () => {
    const tool = defineTool(
      "test-tool",
      "A test tool",
      z.object({ x: z.number() }),
      async ({ x }) => x * 2,
    );

    expect(tool.name).toBe("test-tool");
    expect(tool.description).toBe("A test tool");
  });

  it("generates jsonSchema from the Zod schema", () => {
    const tool = defineTool(
      "math",
      "Do math",
      z.object({
        a: z.number(),
        b: z.string(),
      }),
      async ({ a, b }) => `${a} ${b}`,
    );

    expect(tool.jsonSchema).toBeDefined();
    expect(typeof tool.jsonSchema).toBe("object");
  });

  it("rejects invalid input via schema.parse", () => {
    const tool = defineTool(
      "strict",
      "Strict tool",
      z.object({ val: z.number() }),
      async ({ val }) => val,
    );

    expect(() => tool.schema.parse({ val: "not-a-number" })).toThrow();
  });

  it("accepts valid input and invokes the handler", async () => {
    const tool = defineTool(
      "double",
      "Double a number",
      z.object({ n: z.number() }),
      async ({ n }) => n * 2,
    );

    const result = await tool.handler({ n: 21 }, { sessionId: "test" });
    expect(result).toBe(42);
  });

  it("passes ToolContext to the handler", async () => {
    const tool = defineTool(
      "context-test",
      "Test context passing",
      z.object({ dummy: z.string().optional() }),
      async (_input, ctx) => ctx.sessionId,
    );

    const result = await tool.handler({}, { sessionId: "ctx-test" });
    expect(result).toBe("ctx-test");
  });

  it("allows arbitrary metadata on ToolContext", async () => {
    const tool = defineTool(
      "meta-test",
      "Test metadata",
      z.object({ dummy: z.string().optional() }),
      async (_input, ctx) => ctx.customField as string,
    );

    const result = await tool.handler(
      {},
      { sessionId: "meta", customField: "hello" },
    );
    expect(result).toBe("hello");
  });
});
