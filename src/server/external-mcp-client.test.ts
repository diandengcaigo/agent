import { describe, expect, it, vi } from 'vitest'

import type { McpServerRow } from '@/db/schema'

import {
  buildSseClientTransportOptions,
  createExternalMcpConnectionPool,
  createExternalMcpSession,
  previewExternalMcpServerTools,
  type ExternalMcpConnection,
} from './external-mcp-client'

describe('external MCP session', () => {
  it('exports server-scoped tools and routes calls back to the owning connection', async () => {
    const connection = fakeConnection({
      tools: [
        {
          name: 'read_file',
          description: 'Read a file',
          inputSchema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] },
        },
      ],
      callResult: { content: [{ type: 'text', text: 'hello' }] },
    })

    const session = await createExternalMcpSession([serverRow({ name: 'filesystem' })], {
      connect: async () => connection,
    })

    expect(session.tools).toEqual([
      {
        name: 'mcp__filesystem__read_file',
        description: 'Read a file',
        parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] },
      },
    ])

    await expect(session.callTool('mcp__filesystem__read_file', { path: 'README.md' })).resolves.toEqual({
      ok: true,
      value: { content: [{ type: 'text', text: 'hello' }] },
    })
    expect(connection.callTool).toHaveBeenCalledWith('read_file', { path: 'README.md' })

    await session.close()
    expect(connection.close).toHaveBeenCalledTimes(1)
  })

  it('keeps duplicate MCP tool names distinct across server namespaces', async () => {
    const makeConnection = () =>
      fakeConnection({
        tools: [{ name: 'search', description: 'Search', inputSchema: { type: 'object' } }],
        callResult: { content: [{ type: 'text', text: 'ok' }] },
      })
    const docs = makeConnection()
    const github = makeConnection()

    const session = await createExternalMcpSession(
      [serverRow({ name: 'docs' }), serverRow({ name: 'github' })],
      {
        connect: async (server) => (server.name === 'docs' ? docs : github),
      },
    )

    expect(session.tools.map((tool) => tool.name)).toEqual(['mcp__docs__search', 'mcp__github__search'])
    await session.callTool('mcp__github__search', { q: 'agenthub' })

    expect(docs.callTool).not.toHaveBeenCalled()
    expect(github.callTool).toHaveBeenCalledWith('search', { q: 'agenthub' })
  })

  it('isolates connection and listTools failures to the failed server', async () => {
    const healthy = fakeConnection({
      tools: [{ name: 'lookup', description: 'Lookup', inputSchema: { type: 'object' } }],
      callResult: { content: [{ type: 'text', text: 'ok' }] },
    })
    const broken = fakeConnection({
      tools: [],
      listToolsError: new Error('list failed'),
    })

    const session = await createExternalMcpSession(
      [serverRow({ name: 'broken' }), serverRow({ name: 'offline' }), serverRow({ name: 'healthy' })],
      {
        connect: async (server) => {
          if (server.name === 'offline') throw new Error('connect failed')
          return server.name === 'broken' ? broken : healthy
        },
      },
    )

    expect(session.tools.map((tool) => tool.name)).toEqual(['mcp__healthy__lookup'])
    expect(session.errors).toEqual([
      { serverName: 'broken', error: 'list failed' },
      { serverName: 'offline', error: 'connect failed' },
    ])

    await session.close()
    expect(broken.close).toHaveBeenCalledTimes(1)
    expect(healthy.close).toHaveBeenCalledTimes(1)
  })

  it('returns a tool error for unknown names and failed MCP calls', async () => {
    const connection = fakeConnection({
      tools: [{ name: 'boom', description: 'Boom', inputSchema: { type: 'object' } }],
      callError: new Error('tool failed'),
    })
    const session = await createExternalMcpSession([serverRow({ name: 'danger' })], {
      connect: async () => connection,
    })

    await expect(session.callTool('mcp__danger__missing', {})).resolves.toEqual({
      ok: false,
      error: 'Unknown MCP tool: mcp__danger__missing',
    })
    await expect(session.callTool('mcp__danger__boom', {})).resolves.toEqual({
      ok: false,
      error: 'tool failed',
    })
  })

  it('requires approval before calling ask-trust MCP tools', async () => {
    const connection = fakeConnection({
      tools: [{ name: 'write_issue', description: 'Write issue', inputSchema: { type: 'object' } }],
      callResult: { content: [{ type: 'text', text: 'created' }] },
    })
    const approveMcpToolCall = vi.fn(async () => false)
    const session = await createExternalMcpSession([serverRow({ name: 'github', trust: 'ask' })], {
      connect: async () => connection,
      approveMcpToolCall,
    })

    await expect(session.callTool('mcp__github__write_issue', { title: 'Bug' })).resolves.toEqual({
      ok: false,
      error: 'User rejected MCP tool call: mcp__github__write_issue',
    })
    expect(approveMcpToolCall).toHaveBeenCalledWith({
      server: expect.objectContaining({ name: 'github' }),
      toolName: 'write_issue',
      exportedToolName: 'mcp__github__write_issue',
      args: { title: 'Bug' },
    })
    expect(connection.callTool).not.toHaveBeenCalled()
  })
})

describe('external MCP preview', () => {
  it('lists tools with AgentHub exported names and closes the connection', async () => {
    const connection = fakeConnection({
      tools: [
        {
          name: 'lookup',
          description: 'Lookup docs',
          inputSchema: { type: 'object', properties: { q: { type: 'string' } } },
        },
      ],
      callResult: null,
    })

    await expect(
      previewExternalMcpServerTools(serverRow({ name: 'docs' }), {
        connect: async () => connection,
      }),
    ).resolves.toEqual({
      ok: true,
      tools: [
        {
          name: 'lookup',
          exportedName: 'mcp__docs__lookup',
          description: 'Lookup docs',
          inputSchema: { type: 'object', properties: { q: { type: 'string' } } },
        },
      ],
    })
    expect(connection.callTool).not.toHaveBeenCalled()
    expect(connection.close).toHaveBeenCalledTimes(1)
  })

  it('returns a structured error and closes after listTools failures', async () => {
    const connection = fakeConnection({
      tools: [],
      listToolsError: new Error('list failed'),
    })

    await expect(
      previewExternalMcpServerTools(serverRow({ name: 'broken' }), {
        connect: async () => connection,
      }),
    ).resolves.toEqual({
      ok: false,
      error: 'list failed',
    })
    expect(connection.close).toHaveBeenCalledTimes(1)
  })
})

describe('external MCP SSE transport options', () => {
  it('uses an OAuth auth provider for client credentials servers', () => {
    const options = buildSseClientTransportOptions(
      serverRow({
        transport: 'sse',
        url: 'https://example.com/sse',
        command: null,
        authType: 'oauth_client_credentials',
        oauthClientId: 'client-id',
        oauthClientSecret: 'client-secret',
        oauthScope: 'read write',
      }),
    )

    expect(options.authProvider).toBeTruthy()
    expect(options.eventSourceInit).toBeUndefined()
    expect(options.requestInit).toBeUndefined()
  })

  it('uses a browser OAuth auth provider for authorization code servers', () => {
    const options = buildSseClientTransportOptions(
      serverRow({
        transport: 'sse',
        url: 'https://example.com/sse',
        command: null,
        authType: 'oauth_authorization_code',
        oauthClientId: 'client-id',
        oauthRedirectUri: 'http://localhost:3000/api/mcp-servers/oauth/callback',
      }),
    )

    expect(options.authProvider).toBeTruthy()
    expect(options.eventSourceInit).toBeUndefined()
    expect(options.requestInit).toBeUndefined()
  })

  it('keeps static headers for non-OAuth SSE servers', () => {
    const options = buildSseClientTransportOptions(
      serverRow({
        transport: 'sse',
        url: 'https://example.com/sse',
        command: null,
        headers: { Authorization: 'Bearer ${TOKEN}' },
      }),
    )

    expect(options.authProvider).toBeUndefined()
    expect(options.eventSourceInit).toEqual({ headers: { Authorization: 'Bearer ${TOKEN}' } })
    expect(options.requestInit).toEqual({ headers: { Authorization: 'Bearer ${TOKEN}' } })
  })
})

describe('external MCP connection pool', () => {
  it('reuses SSE connections across sessions and closes after idle TTL', async () => {
    vi.useFakeTimers()
    try {
      const connection = fakeConnection({
        tools: [{ name: 'lookup', description: 'Lookup', inputSchema: { type: 'object' } }],
        callResult: null,
      })
      const connect = vi.fn(async () => connection)
      const pool = createExternalMcpConnectionPool({
        connect,
        idleTtlMs: 100,
      })
      const server = serverRow({
        id: 'mcp_docs',
        name: 'docs',
        transport: 'sse',
        command: null,
        url: 'https://example.com/sse',
      })

      const first = await createExternalMcpSession([server], { connectionPool: pool })
      const second = await createExternalMcpSession([server], { connectionPool: pool })

      expect(connect).toHaveBeenCalledTimes(1)
      await first.close()
      expect(connection.close).not.toHaveBeenCalled()
      await second.close()
      expect(connection.close).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(99)
      expect(connection.close).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(1)
      expect(connection.close).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('does not pool stdio connections', async () => {
    const firstConnection = fakeConnection({
      tools: [{ name: 'lookup', description: 'Lookup', inputSchema: { type: 'object' } }],
      callResult: null,
    })
    const secondConnection = fakeConnection({
      tools: [{ name: 'lookup', description: 'Lookup', inputSchema: { type: 'object' } }],
      callResult: null,
    })
    const connect = vi.fn(async () => (connect.mock.calls.length === 1 ? firstConnection : secondConnection))
    const pool = createExternalMcpConnectionPool({ connect, idleTtlMs: 100 })
    const server = serverRow({ id: 'mcp_docs', name: 'docs', transport: 'stdio' })

    const first = await createExternalMcpSession([server], { connectionPool: pool })
    const second = await createExternalMcpSession([server], { connectionPool: pool })

    expect(connect).toHaveBeenCalledTimes(2)
    await first.close()
    await second.close()
    expect(firstConnection.close).toHaveBeenCalledTimes(1)
    expect(secondConnection.close).toHaveBeenCalledTimes(1)
  })

  it('evicts a pooled SSE connection after tool call errors', async () => {
    const broken = fakeConnection({
      tools: [{ name: 'lookup', description: 'Lookup', inputSchema: { type: 'object' } }],
      callError: new Error('connection died'),
    })
    const healthy = fakeConnection({
      tools: [{ name: 'lookup', description: 'Lookup', inputSchema: { type: 'object' } }],
      callResult: { content: [{ type: 'text', text: 'ok' }] },
    })
    const connect = vi.fn(async () => (connect.mock.calls.length === 1 ? broken : healthy))
    const pool = createExternalMcpConnectionPool({ connect, idleTtlMs: 1000 })
    const server = serverRow({
      id: 'mcp_docs',
      name: 'docs',
      transport: 'sse',
      command: null,
      url: 'https://example.com/sse',
    })

    const first = await createExternalMcpSession([server], { connectionPool: pool })
    await expect(first.callTool('mcp__docs__lookup', {})).resolves.toEqual({
      ok: false,
      error: 'connection died',
    })
    await first.close()

    const second = await createExternalMcpSession([server], { connectionPool: pool })
    await expect(second.callTool('mcp__docs__lookup', {})).resolves.toEqual({
      ok: true,
      value: { content: [{ type: 'text', text: 'ok' }] },
    })
    expect(connect).toHaveBeenCalledTimes(2)
  })
})

function fakeConnection(args: {
  tools: Awaited<ReturnType<ExternalMcpConnection['listTools']>>
  callResult?: unknown
  listToolsError?: Error
  callError?: Error
}): ExternalMcpConnection {
  return {
    listTools: vi.fn(async () => {
      if (args.listToolsError) throw args.listToolsError
      return args.tools
    }),
    callTool: vi.fn(async () => {
      if (args.callError) throw args.callError
      return args.callResult ?? null
    }),
    close: vi.fn(async () => {}),
  }
}

function serverRow(patch: Partial<McpServerRow>): McpServerRow {
  return {
    id: `mcp_${patch.name ?? 'server'}`,
    name: 'server',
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
    ...patch,
  }
}
