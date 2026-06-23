/**
 * MCP server CRUD service.
 * 全局定义 MCP server，Agent 按需 opt-in。
 */
import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { McpServerRow } from '@/db/schema'
import { newMcpServerId } from '@/server/ids'

export interface CreateMcpServerArgs {
  name: string
  transport: 'stdio' | 'sse'
  command?: string | null
  args?: string[] | null
  env?: Record<string, string> | null
  url?: string | null
  headers?: Record<string, string> | null
  trust?: 'always' | 'ask'
  enabled?: boolean
}

export async function createMcpServer(args: CreateMcpServerArgs): Promise<McpServerRow> {
  if (!args.name || !/^[a-z0-9_]+$/.test(args.name)) {
    throw new Error('名称只能包含小写英文字母、数字、下划线')
  }
  if (args.transport === 'stdio' && (!args.command || !args.command.trim())) {
    throw new Error('stdio 模式必须填写 command')
  }
  if (args.transport === 'sse' && (!args.url || !args.url.trim())) {
    throw new Error('SSE 模式必须填写 url')
  }

  const existing = await db.query.mcpServers.findFirst({
    where: eq(schema.mcpServers.name, args.name),
  })
  if (existing) throw new Error(`MCP server "${args.name}" 已存在`)

  const row: typeof schema.mcpServers.$inferInsert = {
    id: newMcpServerId(),
    name: args.name,
    transport: args.transport,
    command: args.command?.trim() || null,
    args: args.args ?? null,
    env: args.env ?? null,
    url: args.url?.trim() || null,
    headers: args.headers ?? null,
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
  trust?: 'always' | 'ask'
  enabled?: boolean
}

export async function updateMcpServer(id: string, patch: UpdateMcpServerPatch): Promise<McpServerRow> {
  const current = await db.query.mcpServers.findFirst({ where: eq(schema.mcpServers.id, id) })
  if (!current) throw new Error(`MCP server not found: ${id}`)

  if (patch.name !== undefined) {
    if (!patch.name || !/^[a-z0-9_]+$/.test(patch.name)) {
      throw new Error('名称只能包含小写英文字母、数字、下划线')
    }
    const dup = await db.query.mcpServers.findFirst({
      where: eq(schema.mcpServers.name, patch.name),
    })
    if (dup && dup.id !== id) throw new Error(`MCP server "${patch.name}" 已存在`)
  }

  const updates: Record<string, unknown> = {}
  if (patch.name !== undefined) updates.name = patch.name
  if (patch.transport !== undefined) updates.transport = patch.transport
  if (patch.command !== undefined) updates.command = patch.command?.trim() || null
  if (patch.args !== undefined) updates.args = patch.args
  if (patch.env !== undefined) updates.env = patch.env
  if (patch.url !== undefined) updates.url = patch.url?.trim() || null
  if (patch.headers !== undefined) updates.headers = patch.headers
  if (patch.trust !== undefined) updates.trust = patch.trust
  if (patch.enabled !== undefined) updates.enabled = patch.enabled

  if (Object.keys(updates).length === 0) return current as unknown as McpServerRow

  await db.update(schema.mcpServers).set(updates).where(eq(schema.mcpServers.id, id))

  const updated = await db.query.mcpServers.findFirst({ where: eq(schema.mcpServers.id, id) })
  if (!updated) throw new Error('Update succeeded but row missing afterwards')
  return updated as unknown as McpServerRow
}

export async function deleteMcpServer(id: string): Promise<void> {
  const row = await db.query.mcpServers.findFirst({ where: eq(schema.mcpServers.id, id) })
  if (!row) throw new Error(`MCP server not found: ${id}`)

  await db.delete(schema.mcpServers).where(eq(schema.mcpServers.id, id))
}

export async function listMcpServers(): Promise<McpServerRow[]> {
  const rows = await db.query.mcpServers.findMany({
    orderBy: (t, { desc }) => [desc(t.createdAt)],
  })
  return rows as unknown as McpServerRow[]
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
