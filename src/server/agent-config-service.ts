import { eq, inArray } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { AgentRow } from '@/db/schema'
import { normalizeAgentAvatar, type AgentConfigPayload, AgentConfigPayloadSchema, toConfigPayload } from '@/shared/agent-config'

import { createCustomAgent } from './agent-service'
import { resolveAgentMcpServers } from './mcp-service'

export async function exportAgentConfig(agentId: string): Promise<AgentConfigPayload> {
  const agent = await db.query.agents.findFirst({
    where: eq(schema.agents.id, agentId),
  })
  if (!agent) throw new Error(`Agent not found: ${agentId}`)
  if (agent.adapterName !== 'custom' && agent.adapterName !== 'claude-code' && agent.adapterName !== 'codex') {
    throw new Error(`Agent "${agent.name}" cannot be exported as a standalone config`)
  }

  return toConfigPayload({
    name: agent.name,
    avatar: normalizeAgentAvatar(agent.avatar),
    description: agent.description,
    capabilities: agent.capabilities,
    systemPrompt: agent.systemPrompt,
    adapterName: agent.adapterName as 'custom' | 'claude-code' | 'codex',
    modelProvider: agent.modelProvider ?? undefined,
    modelId: agent.modelId ?? undefined,
    toolNames: agent.toolNames,
    mcpServerIds: agent.mcpServerIds ?? [],
    workspacePathAllowlist: agent.workspacePathAllowlist ?? [],
    supportsVision: agent.supportsVision,
    isOrchestrator: agent.isOrchestrator,
    apiKey: null,
    apiBaseUrl: agent.apiBaseUrl ?? null,
  })
}

export async function importAgentConfig(payload: unknown): Promise<AgentRow> {
  const parsed = AgentConfigPayloadSchema.parse(payload)
  const { agent } = parsed

  if (agent.mcpServerIds.length > 0) {
    const servers = await resolveAgentMcpServers(agent.mcpServerIds)
    if (servers.length !== agent.mcpServerIds.length) {
      const found = new Set(servers.map((server) => server.id))
      const missing = agent.mcpServerIds.filter((id) => !found.has(id))
      throw new Error(`MCP server(s) not found: ${missing.join(', ')}`)
    }
  }

  const created = await createCustomAgent({
    name: agent.name,
    avatar: agent.avatar,
    description: agent.description,
    capabilities: agent.capabilities,
    systemPrompt: agent.systemPrompt,
    adapterName: agent.adapterName,
    modelProvider: agent.modelProvider,
    modelId: agent.modelId,
    toolNames: agent.toolNames,
    workspacePathAllowlist: agent.workspacePathAllowlist,
    supportsVision: agent.supportsVision,
    apiKey: agent.apiKey ?? null,
    apiBaseUrl: agent.apiBaseUrl ?? null,
    mcpServerIds: agent.mcpServerIds,
    isOrchestrator: agent.isOrchestrator,
  })

  const inserted = await db.query.agents.findFirst({
    where: eq(schema.agents.id, created.id),
  })
  if (!inserted) {
    throw new Error('Imported agent was created but row missing afterwards')
  }
  return inserted
}

export async function listImportableMcpServers(agentMcpServerIds: string[]): Promise<string[]> {
  if (agentMcpServerIds.length === 0) return []
  const rows = await db.query.mcpServers.findMany({
    where: inArray(schema.mcpServers.id, agentMcpServerIds),
  })
  return rows.map((row) => row.id)
}
