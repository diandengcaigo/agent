/**
 * MCP server CRUD service.
 * 全局定义 MCP server，Agent 按需 opt-in。
 */
import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { McpServerRow } from '@/db/schema'
import { newMcpServerId } from '@/server/ids'
import {
  assessMcpCommandRisk,
  isMcpCommandRiskAcknowledgementRequired,
} from '@/shared/mcp-command-risk'

export class McpServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'MCP_SERVER_EXISTS'
      | 'MCP_SERVER_NOT_FOUND'
      | 'MCP_SERVER_VALIDATION'
      | 'MCP_SERVER_RISK_ACK_REQUIRED'
      | 'MCP_SERVER_UPDATE_MISSING_ROW',
  ) {
    super(message)
    this.name = 'McpServiceError'
  }
}

export interface CreateMcpServerArgs {
  name: string
  transport: 'stdio' | 'sse'
  command?: string | null
  args?: string[] | null
  env?: Record<string, string> | null
  url?: string | null
  headers?: Record<string, string> | null
  authType?: 'none' | 'oauth_client_credentials' | 'oauth_authorization_code'
  oauthClientId?: string | null
  oauthClientSecret?: string | null
  oauthScope?: string | null
  oauthRedirectUri?: string | null
  trust?: 'always' | 'ask'
  enabled?: boolean
  riskAcknowledged?: boolean
}

export async function createMcpServer(args: CreateMcpServerArgs): Promise<McpServerRow> {
  validateMcpServerConfig(args)
  assertMcpServerCommandRiskAcknowledged(args)

  const existing = await db.query.mcpServers.findFirst({
    where: eq(schema.mcpServers.name, args.name),
  })
  if (existing) throw new McpServiceError(`MCP server "${args.name}" 已存在`, 'MCP_SERVER_EXISTS')

  const row: typeof schema.mcpServers.$inferInsert = {
    id: newMcpServerId(),
    name: args.name,
    transport: args.transport,
    command: args.command?.trim() || null,
    args: args.args ?? null,
    env: args.env ?? null,
    url: args.url?.trim() || null,
    headers: args.headers ?? null,
    authType: args.authType ?? 'none',
    oauthClientId: args.oauthClientId?.trim() || null,
    oauthClientSecret: args.oauthClientSecret?.trim() || null,
    oauthScope: args.oauthScope?.trim() || null,
    oauthRedirectUri: args.oauthRedirectUri?.trim() || null,
    trust: args.trust ?? 'ask',
    enabled: args.enabled ?? true,
    createdAt: Date.now(),
  }

  await db.insert(schema.mcpServers).values(row)
  return row as unknown as McpServerRow
}

export interface UpdateMcpServerPatch {
  name?: string
  transport?: 'stdio' | 'sse'
  command?: string | null
  args?: string[] | null
  env?: Record<string, string> | null
  url?: string | null
  headers?: Record<string, string> | null
  authType?: 'none' | 'oauth_client_credentials' | 'oauth_authorization_code'
  oauthClientId?: string | null
  oauthClientSecret?: string | null
  oauthScope?: string | null
  oauthRedirectUri?: string | null
  trust?: 'always' | 'ask'
  enabled?: boolean
  riskAcknowledged?: boolean
}

export async function updateMcpServer(id: string, patch: UpdateMcpServerPatch): Promise<McpServerRow> {
  const current = await db.query.mcpServers.findFirst({ where: eq(schema.mcpServers.id, id) })
  if (!current) throw new McpServiceError(`MCP server not found: ${id}`, 'MCP_SERVER_NOT_FOUND')

  const next = {
    name: patch.name ?? current.name,
    transport: patch.transport ?? current.transport,
    command: patch.command !== undefined ? patch.command : current.command,
    args: patch.args !== undefined ? patch.args : current.args,
    env: patch.env !== undefined ? patch.env : current.env,
    url: patch.url !== undefined ? patch.url : current.url,
    headers: patch.headers !== undefined ? patch.headers : current.headers,
    authType: patch.authType ?? current.authType,
    oauthClientId: patch.oauthClientId !== undefined ? patch.oauthClientId : current.oauthClientId,
    oauthClientSecret: patch.oauthClientSecret !== undefined ? patch.oauthClientSecret : current.oauthClientSecret,
    oauthScope: patch.oauthScope !== undefined ? patch.oauthScope : current.oauthScope,
    oauthRedirectUri: patch.oauthRedirectUri !== undefined ? patch.oauthRedirectUri : current.oauthRedirectUri,
    trust: patch.trust ?? current.trust,
    enabled: patch.enabled ?? current.enabled,
  }
  validateMcpServerConfig(next)
  assertMcpServerCommandRiskAcknowledged({
    ...next,
    riskAcknowledged: patch.riskAcknowledged,
  })

  if (patch.name !== undefined) {
    const dup = await db.query.mcpServers.findFirst({
      where: eq(schema.mcpServers.name, patch.name),
    })
    if (dup && dup.id !== id) throw new McpServiceError(`MCP server "${patch.name}" 已存在`, 'MCP_SERVER_EXISTS')
  }

  const updates: Record<string, unknown> = {}
  if (patch.name !== undefined) updates.name = patch.name
  if (patch.transport !== undefined) updates.transport = patch.transport
  if (patch.command !== undefined) updates.command = patch.command?.trim() || null
  if (patch.args !== undefined) updates.args = patch.args
  if (patch.env !== undefined) updates.env = patch.env
  if (patch.url !== undefined) updates.url = patch.url?.trim() || null
  if (patch.headers !== undefined) updates.headers = patch.headers
  if (patch.authType !== undefined) updates.authType = patch.authType
  if (patch.oauthClientId !== undefined) updates.oauthClientId = patch.oauthClientId?.trim() || null
  if (patch.oauthClientSecret !== undefined) updates.oauthClientSecret = patch.oauthClientSecret?.trim() || null
  if (patch.oauthScope !== undefined) updates.oauthScope = patch.oauthScope?.trim() || null
  if (patch.oauthRedirectUri !== undefined) updates.oauthRedirectUri = patch.oauthRedirectUri?.trim() || null
  if (patch.trust !== undefined) updates.trust = patch.trust
  if (patch.enabled !== undefined) updates.enabled = patch.enabled

  if (Object.keys(updates).length === 0) return current as unknown as McpServerRow

  await db.update(schema.mcpServers).set(updates).where(eq(schema.mcpServers.id, id))

  const updated = await db.query.mcpServers.findFirst({ where: eq(schema.mcpServers.id, id) })
  if (!updated) throw new McpServiceError('Update succeeded but row missing afterwards', 'MCP_SERVER_UPDATE_MISSING_ROW')
  return updated as unknown as McpServerRow
}

export async function deleteMcpServer(id: string): Promise<void> {
  const row = await db.query.mcpServers.findFirst({ where: eq(schema.mcpServers.id, id) })
  if (!row) throw new McpServiceError(`MCP server not found: ${id}`, 'MCP_SERVER_NOT_FOUND')

  await db.delete(schema.mcpServers).where(eq(schema.mcpServers.id, id))
  const agents = await db.query.agents.findMany()
  for (const agent of agents) {
    if (!agent.mcpServerIds.includes(id)) continue
    await db
      .update(schema.agents)
      .set({ mcpServerIds: agent.mcpServerIds.filter((serverId) => serverId !== id) })
      .where(eq(schema.agents.id, agent.id))
  }
}

export async function listMcpServers(): Promise<McpServerRow[]> {
  const rows = await db.query.mcpServers.findMany({
    orderBy: (t, { desc }) => [desc(t.createdAt)],
  })
  return rows as unknown as McpServerRow[]
}

export async function getMcpServer(id: string): Promise<McpServerRow | null> {
  const row = await db.query.mcpServers.findFirst({
    where: eq(schema.mcpServers.id, id),
  })
  return (row as unknown as McpServerRow | undefined) ?? null
}

/**
 * Resolve enabled MCP servers for a given agent.
 * Returns the full row for each server in agent.mcpServerIds that is both enabled and exists.
 */
export async function resolveAgentMcpServers(agentMcpServerIds: string[]): Promise<McpServerRow[]> {
  if (!agentMcpServerIds || agentMcpServerIds.length === 0) return []
  const all = await listMcpServers()
  const idSet = new Set(agentMcpServerIds)
  return all.filter((s) => s.enabled && idSet.has(s.id))
}

export function validateMcpServerConfig(config: {
  name?: string | null
  transport?: 'stdio' | 'sse' | null
  command?: string | null
  url?: string | null
  headers?: Record<string, string> | null
  authType?: 'none' | 'oauth_client_credentials' | 'oauth_authorization_code' | null
  oauthClientId?: string | null
  oauthClientSecret?: string | null
  oauthRedirectUri?: string | null
  trust?: 'always' | 'ask' | null
}): void {
  if (!config.name || !/^[a-z0-9_]+$/.test(config.name)) {
    throw new McpServiceError('名称只能包含小写英文字母、数字、下划线', 'MCP_SERVER_VALIDATION')
  }
  if (config.name === 'agenthub') {
    throw new McpServiceError('agenthub 是保留 MCP 命名空间', 'MCP_SERVER_VALIDATION')
  }
  if (!config.transport) {
    throw new McpServiceError('MCP server transport is required', 'MCP_SERVER_VALIDATION')
  }
  if (config.transport === 'stdio' && (!config.command || !config.command.trim())) {
    throw new McpServiceError('stdio 模式必须填写 command', 'MCP_SERVER_VALIDATION')
  }
  if (config.transport === 'sse' && (!config.url || !config.url.trim())) {
    throw new McpServiceError('SSE 模式必须填写 url', 'MCP_SERVER_VALIDATION')
  }
  if (config.authType && !['none', 'oauth_client_credentials', 'oauth_authorization_code'].includes(config.authType)) {
    throw new McpServiceError(
      'MCP server auth type must be none, oauth_client_credentials, or oauth_authorization_code',
      'MCP_SERVER_VALIDATION',
    )
  }
  if (config.authType === 'oauth_client_credentials') {
    if (config.transport !== 'sse') {
      throw new McpServiceError('OAuth is only supported for SSE MCP servers', 'MCP_SERVER_VALIDATION')
    }
    if (!config.oauthClientId?.trim() || !config.oauthClientSecret?.trim()) {
      throw new McpServiceError('OAuth client_credentials requires client id and client secret', 'MCP_SERVER_VALIDATION')
    }
    if (config.headers && Object.keys(config.headers).length > 0) {
      throw new McpServiceError('OAuth MCP servers cannot also define static headers', 'MCP_SERVER_VALIDATION')
    }
  }
  if (config.authType === 'oauth_authorization_code') {
    if (config.transport !== 'sse') {
      throw new McpServiceError('Browser OAuth is only supported for SSE MCP servers', 'MCP_SERVER_VALIDATION')
    }
    if (!config.oauthClientId?.trim()) {
      throw new McpServiceError('OAuth authorization_code requires client id', 'MCP_SERVER_VALIDATION')
    }
    if (config.headers && Object.keys(config.headers).length > 0) {
      throw new McpServiceError('OAuth MCP servers cannot also define static headers', 'MCP_SERVER_VALIDATION')
    }
    if (config.oauthRedirectUri?.trim()) {
      try {
        const url = new URL(config.oauthRedirectUri.trim())
        if (!['http:', 'https:'].includes(url.protocol)) {
          throw new McpServiceError('invalid protocol', 'MCP_SERVER_VALIDATION')
        }
      } catch {
        throw new McpServiceError('OAuth redirect URI must be a valid http(s) URL', 'MCP_SERVER_VALIDATION')
      }
    }
  }
  if (config.trust && !['always', 'ask'].includes(config.trust)) {
    throw new McpServiceError('MCP server trust must be always or ask', 'MCP_SERVER_VALIDATION')
  }
}

export function assertMcpServerCommandRiskAcknowledged(config: {
  transport?: 'stdio' | 'sse' | null
  command?: string | null
  args?: string[] | null
  url?: string | null
  riskAcknowledged?: boolean
}): void {
  const risk = assessMcpCommandRisk(config)
  if (!isMcpCommandRiskAcknowledgementRequired(risk) || config.riskAcknowledged) return
  throw new McpServiceError(
    `MCP server command risk requires acknowledgement: ${risk.reasons.join('; ')}`,
    'MCP_SERVER_RISK_ACK_REQUIRED',
  )
}
