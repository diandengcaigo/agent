import { describe, expect, it, vi } from 'vitest'
import OpenAI from 'openai'

import type { McpServerRow } from '@/db/schema'
import type { StreamEvent } from '@/shared/types'

import { CustomAgentAdapter } from './custom-agent-adapter'
import type { AdapterInput } from './types'

describe('CustomAgentAdapter external MCP support', () => {
  it('exposes external MCP tools, routes MCP calls, and closes the session', async () => {
    const mcpSession = {
      tools: [
        {
          name: 'mcp__docs__lookup',
          description: 'Lookup docs',
          parameters: { type: 'object', properties: { q: { type: 'string' } } },
        },
      ],
      errors: [],
      callTool: vi.fn(async () => ({ ok: true as const, value: { content: [{ type: 'text', text: 'found' }] } })),
      close: vi.fn(async () => {}),
    }
    const createExternalMcpSession = vi.fn(async () => mcpSession)
    const create = vi
      .fn()
      .mockResolvedValueOnce(
        streamChunks([
          {
            choices: [
              {
                delta: {
                  tool_calls: [
                    {
                      index: 0,
                      id: 'call_mcp',
                      function: { name: 'mcp__docs__lookup', arguments: '{"q":"agenthub"}' },
                    },
                  ],
                },
                finish_reason: 'tool_calls',
              },
            ],
          },
        ]),
      )
      .mockResolvedValueOnce(
        streamChunks([
          {
            choices: [{ delta: { content: 'done' }, finish_reason: 'stop' }],
          },
        ]),
      )
    const client = { chat: { completions: { create } } } as unknown as OpenAI
    const adapter = new CustomAgentAdapter({
      buildClient: () => client,
      createExternalMcpSession,
    })

    const events = await collectStream(adapter.stream(adapterInput(), new AbortController().signal))

    expect(createExternalMcpSession).toHaveBeenCalledWith(
      [expect.objectContaining({ name: 'docs' })],
      { approveMcpToolCall: expect.any(Function) },
    )
    expect(create.mock.calls[0][0].tools).toEqual([
      expect.objectContaining({ function: expect.objectContaining({ name: 'mcp__docs__lookup' }) }),
    ])
    expect(mcpSession.callTool).toHaveBeenCalledWith('mcp__docs__lookup', { q: 'agenthub' })
    expect(events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'tool.call', toolName: 'mcp__docs__lookup', args: { q: 'agenthub' } }),
        expect.objectContaining({
          type: 'tool.result',
          callId: 'call_mcp',
          result: { content: [{ type: 'text', text: 'found' }] },
          isError: false,
        }),
      ]),
    )
    expect(mcpSession.close).toHaveBeenCalledTimes(1)
  })
})

async function* streamChunks(chunks: unknown[]): AsyncIterable<unknown> {
  for (const chunk of chunks) yield chunk
}

async function collectStream(stream: AsyncIterable<StreamEvent>): Promise<StreamEvent[]> {
  const events: StreamEvent[] = []
  for await (const event of stream) events.push(event)
  return events
}

function adapterInput(): AdapterInput {
  return {
    agentId: 'ag_custom',
    conversationId: 'conv_1',
    runId: 'run_1',
    prompt: 'Use docs',
    workspacePath: process.cwd(),
    systemPrompt: 'You are a test agent.',
    apiKey: 'test-key',
    apiBaseUrl: null,
    modelId: 'test-model',
    toolNames: [],
    workspacePathAllowlist: [],
    mcpServers: [mcpServerRow()],
    customConfig: { modelProvider: 'openai' },
  }
}

function mcpServerRow(): McpServerRow {
  return {
    id: 'mcp_docs',
    name: 'docs',
    transport: 'stdio',
    command: 'node',
    args: [],
    env: null,
    url: null,
    headers: null,
    authType: 'none',
    oauthClientId: null,
    oauthClientSecret: null,
    oauthScope: null,
    oauthRedirectUri: null,
    oauthState: null,
    oauthCodeVerifier: null,
    oauthTokens: null,
    oauthDiscoveryState: null,
    trust: 'always',
    enabled: true,
    createdAt: 1,
  }
}
