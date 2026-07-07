/**
 * MCP Gateway Service — V2.3 受控扩展
 *
 * 提供 MCP Server 注册、工具发现与执行能力，
 * 通过 ToolGateway 执行 MCP 工具并写入 mcp_server_configs 表。
 */
import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { McpServerRow, McpServerConfigRow } from '@/db/schema'
import { newId } from '@/server/ids'
import { executeToolInvocation } from '@/server/tool-gateway'
import type { ToolContext } from '@/server/tools/types'

// ─── ID helpers ────────────────────────────────────────────────

function newConfigId() {
  return `cfg_${Math.random().toString(36).slice(2, 10)}`
}

// ─── Risk scoring ──────────────────────────────────────────────

const TOOL_RISK_MAP: Record<string, 'low' | 'medium' | 'high'> = {
  fs_read: 'low',
  fs_write: 'medium',
  bash: 'high',
  execute_command: 'high',
  search_files: 'low',
  read_file: 'low',
  write_file: 'low',
  list_directory: 'low',
  artifact_read: 'low',
  artifact_write: 'medium',
  deploy_artifact: 'medium',
  dispatch_task: 'medium',
  handoff: 'medium',
}

/**
 * 返回工具的风险评分。
 * 对已知内置工具返回预设等级，对 MCP 外部工具默认视为 medium。
 */
export function getMcpToolRisk(toolName: string): 'low' | 'medium' | 'high' {
  return TOOL_RISK_MAP[toolName] ?? 'medium'
}

// ─── MCP Server 配置管理 ──────────────────────────────────────

export interface RegisterMcpServerConfig {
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

/**
 * 注册一个 MCP Server 及其配置。
 * 写入 mcp_servers 表和 mcp_server_configs 表。
 */
export async function registerMcpServer(
  name: string,
  transport: 'stdio' | 'sse',
  config: Record<string, string>,
): Promise<McpServerRow> {
  // 先检查是否已存在同名 server
  const existing = await db.query.mcpServers.findFirst({
    where: eq(schema.mcpServers.name, name),
  })

  let serverId: string
  if (existing) {
    serverId = existing.id
    // 更新配置
    for (const [key, value] of Object.entries(config)) {
      const existingCfg = await db.query.mcpServerConfigs.findFirst({
        where: eq(schema.mcpServerConfigs.key, key),
      })
      if (existingCfg) {
        await db
          .update(schema.mcpServerConfigs)
          .set({ value, updated_at: Date.now() })
          .where(eq(schema.mcpServerConfigs.id, existingCfg.id))
      } else {
        await db.insert(schema.mcpServerConfigs).values({
          id: newConfigId(),
          mcp_server_id: serverId,
          key,
          value,
          created_at: Date.now(),
          updated_at: Date.now(),
        })
      }
    }
    return existing as unknown as McpServerRow
  }

  // 创建新 server
  const id = `mcp_${Math.random().toString(36).slice(2, 10)}`
  const now = Date.now()

  await db.insert(schema.mcpServers).values({
    id,
    name,
    transport: transport as 'stdio' | 'sse',
    command: config.command ?? null,
    args: config.args ? (JSON.parse(config.args) as string[]) : null,
    env: config.env ? (JSON.parse(config.env) as Record<string, string>) : null,
    url: config.url ?? null,
    headers: config.headers ? (JSON.parse(config.headers) as Record<string, string>) : null,
    authType: 'none',
    trust: (config.trust as 'always' | 'ask') ?? 'ask',
    enabled: config.enabled !== 'false',
    createdAt: now,
  })

  // 写入配置条目
  for (const [key, value] of Object.entries(config)) {
    await db.insert(schema.mcpServerConfigs).values({
      id: newConfigId(),
      mcp_server_id: id,
      key,
      value,
      created_at: now,
      updated_at: now,
    })
  }

  const row = await db.query.mcpServers.findFirst({
    where: eq(schema.mcpServers.id, id),
  })
  return row as unknown as McpServerRow
}

// ─── Tool discovery ────────────────────────────────────────────

export interface ToolInfo {
  name: string
  description?: string
  inputSchema: Record<string, unknown>
}

/**
 * 发现指定 MCP Server 上的工具列表。
 * 查询 mcp_server_configs 表中该 server 的配置，返回抽象的工具描述。
 */
export async function discoverTools(serverId: string): Promise<ToolInfo[]> {
  const server = await db.query.mcpServers.findFirst({
    where: eq(schema.mcpServers.id, serverId),
  })
  if (!server) return []

  const configs = await db.query.mcpServerConfigs.findMany({
    where: eq(schema.mcpServerConfigs.mcp_server_id, serverId),
  })

  // 从 configs 中提取工具名列表（遵循 key=tool_<name> 约定）
  const tools: ToolInfo[] = []
  for (const cfg of configs) {
    if (cfg.key.startsWith('tool_')) {
      tools.push({
        name: cfg.key.slice(5),
        description: cfg.value,
        inputSchema: {},
      })
    }
  }

  // 如果没有工具配置，返回一个占位工具
  if (tools.length === 0) {
    tools.push({
      name: server.name,
      description: `Tools from MCP server: ${server.name}`,
      inputSchema: {},
    })
  }

  return tools
}

// ─── Tool execution ────────────────────────────────────────────

/**
 * 通过 ToolGateway 执行 MCP 工具。
 * 将 MCP 工具调用路由到标准的 executeToolInvocation 管道。
 */
export async function executeTool(
  serverId: string,
  toolName: string,
  args: unknown,
  ctx: ToolContext,
): Promise<{ ok: boolean; error?: string; value?: unknown }> {
  const server = await db.query.mcpServers.findFirst({
    where: eq(schema.mcpServers.id, serverId),
  })
  if (!server) {
    return { ok: false, error: `MCP server not found: ${serverId}` }
  }

  // 通过 ToolGateway 执行（内部会处理记录、风险、审批等）
  const prefixedName = `${server.name}_${toolName}`
  try {
    const result = await executeToolInvocation(prefixedName, args, ctx)
    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return { ok: false, error: message }
  }
}
