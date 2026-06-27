import { eq, inArray } from 'drizzle-orm'
import { db, schema } from '@/db/client'
import { createHash } from 'crypto'

export const ARCHIVE_VERSION = 1
export const MAX_ARCHIVE_SIZE = 100 * 1024 * 1024
export const MAX_ARTIFACT_SIZE = 10 * 1024 * 1024

// ─── Zod schema ───

import { z } from 'zod'

export const ExportOptionsSchema = z.object({
  agentIds: z.array(z.string().regex(/^ag_/)).optional(),
  skillIds: z.array(z.string().regex(/^sk_/)).optional(),
  includeMemories: z.boolean().optional().default(true),
  includeCronJobs: z.boolean().optional().default(false),
  includeWebhooks: z.boolean().optional().default(false),
  includeConfig: z.boolean().optional().default(true),
  conversationIds: z.array(z.string().regex(/^conv_/)).optional(),
  includeArtifacts: z.boolean().optional().default(false),
}).refine(
  (data) => !data.includeArtifacts || (data.conversationIds && data.conversationIds.length > 0),
  { message: 'includeArtifacts requires conversationIds' },
)

export type ExportOptions = z.infer<typeof ExportOptionsSchema>

// ─── Export types ───

export interface InstanceManifest {
  version: 1
  exportedAt: number
  sourceFingerprint: string
  agentCount: number; skillCount: number
  memoryCount: number; cronCount: number
  webhookCount: number; conversationCount: number
  artifactCount: number
}

export interface AgentExport {
  id: string; name: string; avatar: string
  description: string; capabilities: string[]
  systemPrompt: string; adapterName: string
  modelProvider: string; modelId: string
  toolNames: string[]; supportsVision: boolean
}

export interface SkillExport {
  id: string; name: string; description: string
  content: string; triggerKeywords: string[]; tags: string[]
}

export interface ConfigExport {
  anthropicBaseUrl: string | null
}

export interface MemoryExport {
  id: string; type: 'fact' | 'decision' | 'lesson' | 'convention'
  content: string; tags: string[]
}

export interface CronJobExport {
  id: string; name: string; schedule: string; prompt: string
  skillIds: string[]; agentId: string; conversationId: string
  enabled: boolean; lastRunAt: number | null
  lastRunStatus: 'success' | 'failed' | null
  nextRunAt: number
}

export interface WebhookExport {
  id: string; name: string; path: string; skillIds: string[]
  secret: string; prompt: string
  agentId: string; conversationId: string
  enabled: boolean
}

export interface ConversationExport {
  id: string; title: string
  mode: 'single' | 'group'; agentIds: string[]
  messages: MessageExport[]
}

export interface MessageExport {
  id: string; role: string
  parts: unknown
  createdAt: number
}

export interface ArtifactExport {
  id: string; type: string; name: string
  content: string; conversationId: string
  version: number; parentArtifactId: string | null
  createdByAgentId: string; createdAt: number
}

export interface InstancePackage {
  manifest: InstanceManifest
  agents: AgentExport[]; skills: SkillExport[]
  config: ConfigExport | null; memories: MemoryExport[]
  cronJobs: CronJobExport[]; webhooks: WebhookExport[]
  conversations: ConversationExport[]
  artifacts: ArtifactExport[]
}

// ─── Import types ───

export type ConflictStrategy = 'skip' | 'overwrite' | 'rename'

export interface ConflictResolution {
  id: string; type: string
  strategy: ConflictStrategy; newName?: string
}

export interface ImportError {
  itemType: string; itemId: string; message: string
}

export interface ImportResult {
  imported: Record<string, number>
  skipped: number; errors: ImportError[]
}

// ─── Sanitize ───

type SanitizableAgent = {
  [key: string]: unknown
  id?: string
  name?: string
  avatar?: string | null
  description?: string | null
  capabilities?: unknown
  systemPrompt?: string | null
  adapterName?: string | null
  modelProvider?: string | null
  modelId?: string | null
  toolNames?: unknown
  supportsVision?: boolean | null
}

export function sanitizeAgent(row: SanitizableAgent): AgentExport {
  return {
    id: row.id ?? '',
    name: row.name ?? '',
    avatar: row.avatar ?? '🤖',
    description: row.description ?? '',
    capabilities: Array.isArray(row.capabilities) ? row.capabilities : [],
    systemPrompt: row.systemPrompt ?? '',
    adapterName: row.adapterName ?? 'custom',
    modelProvider: row.modelProvider ?? 'deepseek',
    modelId: row.modelId ?? 'deepseek-chat',
    toolNames: Array.isArray(row.toolNames) ? row.toolNames : [],
    supportsVision: row.supportsVision ?? false,
  }
}

// ─── Gather functions ───

export async function gatherAgents(agentIds?: string[]): Promise<AgentExport[]> {
  const rows = agentIds?.length
    ? await db.query.agents.findMany({
        where: inArray(schema.agents.id, agentIds),
      })
    : await db.query.agents.findMany()
  return rows
    .filter((row) => !row.isBuiltin)
    .map((row) => sanitizeAgent(row))
}

export async function gatherSkills(skillIds?: string[]): Promise<SkillExport[]> {
  const rows = skillIds?.length
    ? await db.query.agentSkills.findMany({
        where: inArray(schema.agentSkills.id, skillIds),
      })
    : await db.query.agentSkills.findMany()
  return rows
    .map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description ?? '',
      content: row.content ?? '',
      triggerKeywords: (row.triggerKeywords as string[]) ?? [],
      tags: (row.tags as string[]) ?? [],
    }))
}

export async function gatherConfig(): Promise<ConfigExport> {
  const row = await db.query.appSettings.findFirst()
  return { anthropicBaseUrl: row?.anthropicBaseUrl ?? null }
}

export async function gatherMemories(): Promise<MemoryExport[]> {
  const rows = await db.query.projectMemories.findMany()
  return rows.map((row) => ({
    id: row.id,
    type: row.type as MemoryExport['type'],
    content: row.content,
    tags: [],
  }))
}

export async function gatherCronJobs(): Promise<CronJobExport[]> {
  const rows = await db.query.cronJobs.findMany()
  return rows.map((row) => ({
    id: row.id,
    name: row.name ?? row.id.slice(0, 8),
    schedule: row.schedule,
    prompt: row.prompt,
    skillIds: row.skillIds ?? [],
    agentId: row.agentId,
    conversationId: row.conversationId,
    enabled: row.enabled,
    lastRunAt: row.lastRunAt,
    lastRunStatus: row.lastRunStatus,
    nextRunAt: row.nextRunAt,
  }))
}

export async function gatherWebhooks(): Promise<WebhookExport[]> {
  const rows = await db.query.webhookSubscriptions.findMany()
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    path: row.path,
    secret: row.secret,
    prompt: row.prompt,
    skillIds: (row.skillIds as string[]) ?? [],
    agentId: row.agentId,
    conversationId: row.conversationId,
    enabled: row.enabled,
  }))
}

export async function gatherConversations(
  ids: string[],
  includeArtifacts: boolean,
): Promise<{ conversations: ConversationExport[]; artifacts: ArtifactExport[] }> {
  const convRows = await db.query.conversations.findMany({
    where: inArray(schema.conversations.id, ids),
  })
  const conversations: ConversationExport[] = []
  const artifacts: ArtifactExport[] = []

  for (const conv of convRows) {
    const msgRows = await db.query.messages.findMany({
      where: eq(schema.messages.conversationId, conv.id),
      orderBy: (messages, { asc }) => [asc(messages.createdAt)],
      limit: 1000,
    })
    conversations.push({
      id: conv.id,
      title: conv.title,
      mode: conv.mode as 'single' | 'group',
      agentIds: (conv.agentIds as string[]) ?? [],
      messages: msgRows.map((msg) => ({
        id: msg.id,
        role: msg.role,
        parts: msg.parts,
        createdAt: msg.createdAt ?? 0,
      })),
    })
  }

  if (includeArtifacts) {
    const artRows = await db.query.artifacts.findMany({
      where: inArray(schema.artifacts.conversationId, ids),
    })
    for (const art of artRows) {
      const content = JSON.stringify(art.content)
      if (!content || Buffer.byteLength(content, 'utf8') > MAX_ARTIFACT_SIZE) continue
      artifacts.push({
        id: art.id,
        type: art.type ?? 'unknown',
        name: art.title ?? art.id.slice(0, 12),
        content,
        conversationId: art.conversationId,
        version: art.version,
        parentArtifactId: art.parentArtifactId,
        createdByAgentId: art.createdByAgentId,
        createdAt: art.createdAt,
      })
    }
  }

  return { conversations, artifacts }
}

// ─── Build manifest ───

function buildManifest(
  agents: AgentExport[],
  skills: SkillExport[],
  memories: MemoryExport[],
  cronJobs: CronJobExport[],
  webhooks: WebhookExport[],
  convData: { conversations: ConversationExport[]; artifacts: ArtifactExport[] },
): InstanceManifest {
  return {
    version: 1,
    exportedAt: Date.now(),
    sourceFingerprint: createHash('sha256').update(process.cwd()).digest('hex').slice(0, 16),
    agentCount: agents.length,
    skillCount: skills.length,
    memoryCount: memories.length,
    cronCount: cronJobs.length,
    webhookCount: webhooks.length,
    conversationCount: convData.conversations.length,
    artifactCount: convData.artifacts.length,
  }
}

// ─── Main export ───

export async function exportInstance(options: ExportOptions): Promise<{
  pkg: InstancePackage; buffer: Buffer
}> {
  const [
    agents,
    skills,
    config,
    memories,
    cronJobs,
    webhooks,
    convData,
  ] = await Promise.all([
    gatherAgents(options.agentIds),
    gatherSkills(options.skillIds),
    options.includeConfig !== false ? gatherConfig() : Promise.resolve(null),
    options.includeMemories !== false ? gatherMemories() : Promise.resolve([]),
    options.includeCronJobs === true ? gatherCronJobs() : Promise.resolve([]),
    options.includeWebhooks === true ? gatherWebhooks() : Promise.resolve([]),
    options.conversationIds?.length
      ? gatherConversations(options.conversationIds, options.includeArtifacts === true)
      : Promise.resolve({ conversations: [], artifacts: [] }),
  ])

  const pkg: InstancePackage = {
    manifest: buildManifest(agents, skills, memories ?? [], cronJobs, webhooks, convData),
    agents,
    skills,
    config: config ?? null,
    memories: memories ?? [],
    cronJobs,
    webhooks,
    conversations: convData.conversations,
    artifacts: convData.artifacts,
  }

  return { pkg, buffer: await packArchive(pkg) }
}

export async function packArchive(pkg: InstancePackage): Promise<Buffer> {
  const json = JSON.stringify(pkg)
  const { gzipSync } = await import('zlib')
  const compressed = gzipSync(json)

  if (compressed.length > MAX_ARCHIVE_SIZE) {
    throw new Error('Archive exceeds maximum size of 100MB')
  }

  return compressed
}
