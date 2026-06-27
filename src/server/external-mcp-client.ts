import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { ClientCredentialsProvider } from '@modelcontextprotocol/sdk/client/auth-extensions.js'
import { SSEClientTransport, type SSEClientTransportOptions } from '@modelcontextprotocol/sdk/client/sse.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

import type { McpServerRow } from '@/db/schema'

import { buildChildProcessEnv } from './adapters/adapter-utils'
import { createBrowserOAuthProvider, resolveBrowserOAuthRedirectUri } from './mcp-oauth'
import type { ToolResult } from './tools/types'

export interface ExternalMcpTool {
  name: string
  description: string
  parameters: Record<string, unknown>
}

export interface ExternalMcpToolInfo {
  name: string
  description?: string
  inputSchema: Record<string, unknown>
}

export interface ExternalMcpToolPreview {
  name: string
  exportedName: string
  description?: string
  inputSchema: Record<string, unknown>
}

export type ExternalMcpPreviewResult =
  | { ok: true; tools: ExternalMcpToolPreview[] }
  | { ok: false; error: string }

export interface ExternalMcpConnection {
  listTools(): Promise<ExternalMcpToolInfo[]>
  callTool(toolName: string, args: unknown): Promise<unknown>
  close(): Promise<void>
}

export interface ExternalMcpSession {
  tools: ExternalMcpTool[]
  errors: Array<{ serverName: string; error: string }>
  callTool(toolName: string, args: unknown): Promise<ToolResult>
  close(): Promise<void>
}

export type ConnectExternalMcpServer = (server: McpServerRow) => Promise<ExternalMcpConnection>
export interface ExternalMcpConnectionLease {
  connection: ExternalMcpConnection
  release(): Promise<void>
  invalidate(): Promise<void>
}

export interface ExternalMcpConnectionPool {
  acquire(server: McpServerRow): Promise<ExternalMcpConnectionLease>
}

export type ApproveExternalMcpToolCall = (request: {
  server: McpServerRow
  toolName: string
  exportedToolName: string
  args: unknown
}) => Promise<boolean>

export async function createExternalMcpSession(
  servers: McpServerRow[] | undefined,
  options: {
    connect?: ConnectExternalMcpServer
    connectionPool?: ExternalMcpConnectionPool
    approveMcpToolCall?: ApproveExternalMcpToolCall
  } = {},
): Promise<ExternalMcpSession> {
  const connect = options.connect ?? connectExternalMcpServer
  const leases: ExternalMcpConnectionLease[] = []
  const routeByExportedName = new Map<
    string,
    { connection: ExternalMcpConnection; server: McpServerRow; toolName: string }
  >()
  const tools: ExternalMcpTool[] = []
  const errors: Array<{ serverName: string; error: string }> = []

  for (const server of servers ?? []) {
    let lease: ExternalMcpConnectionLease
    try {
      lease = options.connectionPool
        ? await options.connectionPool.acquire(server)
        : createSingleUseConnectionLease(await connect(server))
      leases.push(lease)
    } catch (err) {
      errors.push({ serverName: server.name, error: errorMessage(err) })
      continue
    }

    let serverTools: ExternalMcpToolInfo[]
    try {
      serverTools = await lease.connection.listTools()
    } catch (err) {
      errors.push({ serverName: server.name, error: errorMessage(err) })
      await lease.invalidate()
      continue
    }

    for (const tool of serverTools) {
      const exportedName = formatExternalMcpToolName(server.name, tool.name)
      tools.push({
        name: exportedName,
        description: tool.description ?? `External MCP tool ${server.name}.${tool.name}`,
        parameters: tool.inputSchema,
      })
      routeByExportedName.set(exportedName, { connection: lease.connection, server, toolName: tool.name })
    }
  }

  return {
    tools,
    errors,
    async callTool(toolName, args) {
      const route = routeByExportedName.get(toolName)
      if (!route) return { ok: false, error: `Unknown MCP tool: ${toolName}` }
      if (route.server.trust === 'ask') {
        const approved =
          (await options.approveMcpToolCall?.({
            server: route.server,
            toolName: route.toolName,
            exportedToolName: toolName,
            args,
          })) ?? false
        if (!approved) return { ok: false, error: `User rejected MCP tool call: ${toolName}` }
      }
      try {
        return { ok: true, value: await route.connection.callTool(route.toolName, args) }
      } catch (err) {
        const lease = leases.find((candidate) => candidate.connection === route.connection)
        await lease?.invalidate()
        return { ok: false, error: errorMessage(err) }
      }
    },
    async close() {
      await Promise.allSettled(leases.map((lease) => lease.release()))
    },
  }
}

export async function previewExternalMcpServerTools(
  server: McpServerRow,
  options: { connect?: ConnectExternalMcpServer } = {},
): Promise<ExternalMcpPreviewResult> {
  let connection: ExternalMcpConnection | null = null
  try {
    connection = await (options.connect ?? connectExternalMcpServer)(server)
    const tools = await connection.listTools()
    return {
      ok: true,
      tools: tools.map((tool) => ({
        name: tool.name,
        exportedName: formatExternalMcpToolName(server.name, tool.name),
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    }
  } catch (err) {
    return { ok: false, error: errorMessage(err) }
  } finally {
    await connection?.close().catch(() => undefined)
  }
}

export function isExternalMcpToolName(toolName: string): boolean {
  return toolName.startsWith('mcp__')
}

export function formatExternalMcpToolName(serverName: string, toolName: string): string {
  return `mcp__${serverName}__${toolName}`
}

export function buildSseClientTransportOptions(server: McpServerRow): SSEClientTransportOptions {
  if (server.authType === 'oauth_client_credentials') {
    return {
      authProvider: new ClientCredentialsProvider({
        clientId: server.oauthClientId ?? '',
        clientSecret: server.oauthClientSecret ?? '',
        clientName: 'AgentHub',
        ...(server.oauthScope ? { scope: server.oauthScope } : {}),
      }),
    }
  }
  if (server.authType === 'oauth_authorization_code') {
    const redirectUri = resolveBrowserOAuthRedirectUri(server, 'http://localhost:3000')
    return {
      authProvider: createBrowserOAuthProvider(server.id, redirectUri),
    }
  }
  return {
    ...(server.headers
      ? {
          eventSourceInit: { headers: server.headers } as unknown as SSEClientTransportOptions['eventSourceInit'],
          requestInit: { headers: server.headers },
        }
      : {}),
  }
}

export function createExternalMcpConnectionPool(options: {
  connect?: ConnectExternalMcpServer
  idleTtlMs?: number
} = {}): ExternalMcpConnectionPool {
  const connect = options.connect ?? connectExternalMcpServer
  const idleTtlMs = options.idleTtlMs ?? 5 * 60 * 1000
  const entries = new Map<
    string,
    {
      connection: ExternalMcpConnection
      refCount: number
      closeTimer: ReturnType<typeof setTimeout> | null
      invalidated: boolean
    }
  >()

  return {
    async acquire(server) {
      if (server.transport !== 'sse') {
        return createSingleUseConnectionLease(await connect(server))
      }

      const key = connectionPoolKey(server)
      let entry = entries.get(key)
      if (!entry || entry.invalidated) {
        entry = {
          connection: await connect(server),
          refCount: 0,
          closeTimer: null,
          invalidated: false,
        }
        entries.set(key, entry)
      }
      if (entry.closeTimer) {
        clearTimeout(entry.closeTimer)
        entry.closeTimer = null
      }
      entry.refCount += 1

      return {
        connection: entry.connection,
        async release() {
          if (entry.invalidated) return
          entry.refCount = Math.max(0, entry.refCount - 1)
          if (entry.refCount > 0 || entry.closeTimer) return
          entry.closeTimer = setTimeout(() => {
            if (entry.refCount > 0 || entry.invalidated) return
            entries.delete(key)
            void entry.connection.close().catch(() => undefined)
          }, idleTtlMs)
        },
        async invalidate() {
          if (entry.invalidated) return
          entry.invalidated = true
          if (entry.closeTimer) clearTimeout(entry.closeTimer)
          entries.delete(key)
          await entry.connection.close().catch(() => undefined)
        },
      }
    },
  }
}

export async function connectExternalMcpServer(server: McpServerRow): Promise<ExternalMcpConnection> {
  const client = new Client({ name: 'agenthub-custom-adapter', version: '1.0.0' })
  const transport =
    server.transport === 'stdio'
      ? new StdioClientTransport({
          command: server.command ?? '',
          args: server.args ?? [],
          env: { ...buildChildProcessEnv(), ...(server.env ?? {}) },
          stderr: 'pipe',
        })
      : new SSEClientTransport(new URL(server.url ?? ''), buildSseClientTransportOptions(server))

  await client.connect(transport)

  return {
    async listTools() {
      const result = await client.listTools()
      return result.tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      }))
    },
    async callTool(toolName, args) {
      return client.callTool({ name: toolName, arguments: normalizeToolArgs(args) })
    },
    async close() {
      await client.close()
    },
  }
}

function normalizeToolArgs(args: unknown): Record<string, unknown> {
  if (args !== null && typeof args === 'object' && !Array.isArray(args)) return args as Record<string, unknown>
  return {}
}

function createSingleUseConnectionLease(connection: ExternalMcpConnection): ExternalMcpConnectionLease {
  let closed = false
  return {
    connection,
    async release() {
      if (closed) return
      closed = true
      await connection.close()
    },
    async invalidate() {
      if (closed) return
      closed = true
      await connection.close().catch(() => undefined)
    },
  }
}

function connectionPoolKey(server: McpServerRow): string {
  return JSON.stringify({
    id: server.id,
    transport: server.transport,
    url: server.url,
    headers: server.headers ?? null,
    authType: server.authType,
    oauthClientId: server.oauthClientId,
    oauthClientSecret: server.oauthClientSecret,
    oauthScope: server.oauthScope,
    oauthRedirectUri: server.oauthRedirectUri,
  })
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}
