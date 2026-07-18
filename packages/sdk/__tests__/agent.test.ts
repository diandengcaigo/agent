import { describe, it, expect } from "vitest";
import { defineAgent, defineTool } from "../src/index.js";
import { z } from "zod";

describe("defineAgent", () => {
  const dummyTool = defineTool(
    "dummy",
    "A dummy tool",
    z.object({ msg: z.string() }),
    async ({ msg }) => `processed: ${msg}`,
  );

  it("creates an agent with the given config", () => {
    const agent = defineAgent({
      name: "test-agent",
      description: "An agent for testing",
      systemPrompt: "You are a test agent.",
      tools: [dummyTool],
    });

    expect(agent.name).toBe("test-agent");
    expect(agent.description).toBe("An agent for testing");
    expect(agent.systemPrompt).toBe("You are a test agent.");
    expect(agent.tools).toHaveLength(1);
    expect(agent.tools[0].name).toBe("dummy");
  });

  it("converts to CreateAgentArgs correctly", () => {
    const agent = defineAgent({
      name: "converter",
      description: "Convert me",
      systemPrompt: "System says hi",
      tools: [dummyTool],
    });

    const args = agent.toCreateAgentArgs();

    expect(args.name).toBe("converter");
    expect(args.description).toBe("Convert me");
    expect(args.systemPrompt).toBe("System says hi");
    expect(args.tools).toEqual([
      {
        name: "dummy",
        description: "A dummy tool",
        jsonSchema: expect.any(Object),
      },
    ]);
  });

  it("preserves optional model field", () => {
    const agent = defineAgent({
      name: "model-agent",
      description: "Has a model",
      systemPrompt: "Test",
      tools: [],
      model: "gpt-4",
    });

    expect(agent.model).toBe("gpt-4");
    expect(agent.toCreateAgentArgs().model).toBe("gpt-4");
  });

  it("works with model unset (undefined)", () => {
    const agent = defineAgent({
      name: "no-model",
      description: "No model specified",
      systemPrompt: "Test",
      tools: [],
    });

    expect(agent.model).toBeUndefined();
    expect(agent.toCreateAgentArgs().model).toBeUndefined();
  });

  it("supports multiple tools", () => {
    const toolA = defineTool(
      "a",
      "Tool A",
      z.object({ x: z.number() }),
      async ({ x }) => x,
    );
    const toolB = defineTool(
      "b",
      "Tool B",
      z.object({ y: z.string() }),
      async ({ y }) => y,
    );

    const agent = defineAgent({
      name: "multi-tool",
      description: "Has two tools",
      systemPrompt: "Test",
      tools: [toolA, toolB],
    });

    expect(agent.tools).toHaveLength(2);
    expect(agent.tools.map((t) => t.name)).toEqual(["a", "b"]);
  });
});
