import { describe, expect, it, vi } from 'vitest'

import {
  buildClaudeCodeExternalMcpServers,
  filterAgentHubMcpToolsForRun,
  resolveExternalMcpToolPermission,
} from './claude-code-adapter'
import type { McpServerRow } from '@/db/schema'

const allTools = [
  { name: 'plan_tasks' },
  { name: 'ask_user' },
  { name: 'fs_list' },
  { name: 'read_artifact' },
  { name: 'write_artifact' },
  { name: 'deploy_artifact' },
  { name: 'deploy_workspace' },
  { name: 'report_task_result' },
]

describe('ClaudeCodeAdapter AgentHub MCP tool filtering', () => {
  it('exposes only explicitly configured AgentHub tools during normal execution', () => {
    const filtered = filterAgentHubMcpToolsForRun(
      ['read_artifact', 'report_task_result'],
      allTools,
    )

    expect(filtered.map((tool) => tool.name)).toEqual(['read_artifact', 'report_task_result'])
  })

  it('exposes no AgentHub MCP tools when the agent has no configured toolNames', () => {
    const filtered = filterAgentHubMcpToolsForRun([], allTools)

    expect(filtered).toEqual([])
  })

  it('limits the orchestrator plan stage to planning-safe tools', () => {
    const filtered = filterAgentHubMcpToolsForRun(
      ['plan_tasks', 'write_artifact', 'deploy_artifact', 'ask_user', 'read_artifact'],
      allTools,
    )

    expect(filtered.map((tool) => tool.name)).toEqual([
      'plan_tasks',
      'ask_user',
      'fs_list',
      'read_artifact',
    ])
  })
})

describe('ClaudeCodeAdapter external MCP server config', () => {
  it('maps enabled stdio and SSE rows to Claude SDK mcpServers config', () => {
    const configs = buildClaudeCodeExternalMcpServers([
      mcpServer({
        id: 'mcp_fs',
        name: 'filesystem',
        transport: 'stdio',
        command: 'npx',
        args: ['-y', '@modelcontextprotocol/server-filesystem', 'E:\\workspace'],
        env: { TOKEN: '${TOKEN}' },
      }),
      mcpServer({
        id: 'mcp_docs',
        name: 'docs',
        transport: 'sse',
        url: 'https://example.com/sse',
        headers: { Authorization: 'Bearer ${DOCS_TOKEN}' },
      }),
    ])

    expect(configs).toEqual({
      filesystem: {
        type: 'stdio',
        command: 'npx',
        args: ['-y', '@modelcontextprotocol/server-filesystem', 'E:\\workspace'],
        env: { TOKEN: '${TOKEN}' },
      },
      docs: {
        type: 'sse',
        url: 'https://example.com/sse',
        headers: { Authorization: 'Bearer ${DOCS_TOKEN}' },
      },
    })
  })
})

describe('ClaudeCodeAdapter external MCP permission bridge', () => {
  it('asks for approval for trust=ask external MCP tools', async () => {
    const approve = vi.fn(async () => true)
    const result = await resolveExternalMcpToolPermission(
      'mcp__github__write_issue',
      { title: 'Bug' },
      {
        input: adapterInput({
          mcpServers: [mcpServer({ name: 'github', trust: 'ask' })],
        }),
        signal: new AbortController().signal,
        approveMcpToolCall: approve,
      },
    )

    expect(result).toEqual({ approved: true })
    expect(approve).toHaveBeenCalledWith({
      conversationId: 'conv_1',
      agentId: 'ag_1',
      runId: 'run_1',
      serverName: 'github',
      toolName: 'write_issue',
      exportedToolName: 'mcp__github__write_issue',
      args: { title: 'Bug' },
      abortSignal: expect.any(AbortSignal),
    })
  })

  it('does not ask for trust=always external MCP tools', async () => {
    const approve = vi.fn(async () => true)
    const result = await resolveExternalMcpToolPermission(
      'mcp__docs__lookup',
      { q: 'agenthub' },
      {
        input: adapterInput({
          mcpServers: [mcpServer({ name: 'docs', trust: 'always' })],
        }),
        signal: new AbortController().signal,
        approveMcpToolCall: approve,
      },
    )

    expect(result).toEqual({ approved: true })
    expect(approve).not.toHaveBeenCalled()
  })
})

function adapterInput(overrides: Partial<import('./types').AdapterInput> = {}): import('./types').AdapterInput {
  return {
    agentId: 'ag_1',
    conversationId: 'conv_1',
    runId: 'run_1',
    prompt: 'prompt',
    workspacePath: process.cwd(),
    systemPrompt: 'system',
    apiKey: null,
    apiBaseUrl: null,
    modelId: null,
    toolNames: [],
    workspacePathAllowlist: [],
    ...overrides,
  }
}

function mcpServer(overrides: Partial<McpServerRow>): McpServerRow {
  return {
    id: 'mcp_test',
    name: 'test',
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
    trust: 'ask',
    enabled: true,
    createdAt: 1,
    ...overrides,
  }
}
