import { describe, it, expect } from "vitest";
import { defineAgent, defineTool, createTestHarness } from "../src/index.js";
import { z } from "zod";

describe("createTestHarness", () => {
  const greetTool = defineTool(
    "greet",
    "Greet someone",
    z.object({ name: z.string() }),
    async ({ name }) => `Hello, ${name}!`,
  );

  const agent = defineAgent({
    name: "greeter",
    description: "A friendly greeter",
    systemPrompt: "You are a greeter.",
    tools: [greetTool],
  });

  it("returns a result with messages, toolCalls, output, and tokenEstimate", async () => {
    const harness = createTestHarness(agent);
    const result = await harness.run("Greet Alice");

    expect(result).toHaveProperty("messages");
    expect(result).toHaveProperty("toolCalls");
    expect(result).toHaveProperty("output");
    expect(result).toHaveProperty("tokenEstimate");
  });

  it("includes system and user messages", async () => {
    const harness = createTestHarness(agent);
    const result = await harness.run("Say hi");

    expect(result.messages.length).toBeGreaterThanOrEqual(2);
    expect(result.messages[0].role).toBe("system");
    expect(result.messages[0].content).toBe("You are a greeter.");
    expect(result.messages[1].role).toBe("user");
    expect(result.messages[1].content).toBe("Say hi");
  });

  it("executes registered tools during simulation", async () => {
    const harness = createTestHarness(agent);
    const result = await harness.run("Greet Bob");

    expect(result.toolCalls.length).toBeGreaterThanOrEqual(1);
    const greetCall = result.toolCalls.find((tc) => tc.name === "greet");
    expect(greetCall).toBeDefined();
  });

  it("includes tool results in messages", async () => {
    const harness = createTestHarness(agent);
    const result = await harness.run("Greet Charlie");

    const toolMessages = result.messages.filter((m) => m.role === "tool");
    expect(toolMessages.length).toBeGreaterThanOrEqual(1);
    expect(toolMessages[0].content).toContain("Hello");
  });

  it("generates synthetic assistant output", async () => {
    const harness = createTestHarness(agent);
    const result = await harness.run("Hey there");

    const assistantMsg = result.messages.find((m) => m.role === "assistant");
    expect(assistantMsg).toBeDefined();
    expect(assistantMsg!.content).toContain("[Mock Agent: greeter]");
    expect(assistantMsg!.content).toContain("Received input: \"Hey there\"");
  });

  it("computes a positive token estimate", async () => {
    const harness = createTestHarness(agent);
    const result = await harness.run("Test");

    expect(result.tokenEstimate).toBeGreaterThan(0);
  });

  it("reports no tool calls for agents with zero tools", async () => {
    const emptyAgent = defineAgent({
      name: "empty",
      description: "No tools",
      systemPrompt: "You have no tools.",
      tools: [],
    });

    const harness = createTestHarness(emptyAgent);
    const result = await harness.run("Do something");

    expect(result.toolCalls).toHaveLength(0);
    expect(result.output).toContain("No tools were triggered.");
  });
});
