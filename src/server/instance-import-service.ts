import { inArray } from 'drizzle-orm'
import { db, schema } from '@/db/client'
import { gunzipSync } from 'zlib'
import type {
  AgentInsert,
  AgentSkillInsert,
  ConversationInsert,
  MessageInsert,
  ProjectMemoryInsert,
} from '@/db/schema'
import type {
  InstancePackage,
  ImportResult,
  ConflictResolution,
  MemoryExport,
  WebhookExport,
} from '@/server/instance-export-service'
import { ARCHIVE_VERSION, MAX_ARCHIVE_SIZE } from '@/server/instance-export-service'

export type ConflictStrategy = 'skip' | 'overwrite' | 'rename'
export type ConflictEntityType = 'agent' | 'skill' | 'memory' | 'cron' | 'webhook' | 'conversation'

export interface PreviewItem {
  id: string; name: string
  status: 'new' | 'conflict'
  existingName?: string
}

export interface ImportPreview {
  manifest: InstancePackage['manifest']
  agents: PreviewItem[]; skills: PreviewItem[]
  memories: PreviewItem[]; cronJobs: PreviewItem[]
  webhooks: PreviewItem[]; conversations: PreviewItem[]
  conflictCount: number; cleanCount: number; newCount: number
}

export interface ImportError {
  itemType: string; itemId: string; message: string
}

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

// ─── Unpack ───

export function unpackArchive(buffer: Buffer): InstancePackage {
  const data = gunzipSync(buffer)
  if (data.length > MAX_ARCHIVE_SIZE * 2) {
    throw new Error('Archive too large after decompression')
  }
  const pkg = JSON.parse(data.toString('utf8')) as InstancePackage
  if (!pkg.manifest || pkg.manifest.version !== ARCHIVE_VERSION) {
    throw new Error(`Unsupported archive version: ${pkg.manifest?.version ?? 'unknown'}`)
  }
  return pkg
}

// ─── Preview (dry-run) ───

export async function previewImport(pkg: InstancePackage): Promise<ImportPreview> {
  const [agents, skills, memories, cronJobs, webhooks, conversations] =
    await Promise.all([
      checkConflicts('agents', pkg.agents.map(a => a.id)),
      checkConflicts('agentSkills', pkg.skills.map(s => s.id)),
      checkMemoriesByContent(pkg.memories),
      checkConflicts('cronJobs', pkg.cronJobs.map(c => c.id)),
      checkWebhooksByPath(pkg.webhooks),
      checkConflicts('conversations', pkg.conversations.map(c => c.id)),
    ])

  const all = [...agents, ...skills, ...memories, ...cronJobs, ...webhooks, ...conversations]
  return {
    manifest: pkg.manifest,
    agents, skills, memories, cronJobs, webhooks, conversations,
    conflictCount: all.filter(i => i.status === 'conflict').length,
    cleanCount: all.filter(i => i.status === 'new').length,
    newCount: all.filter(i => i.status === 'new').length,
  }
}

async function checkConflicts(
  tableName: 'agents' | 'agentSkills' | 'conversations' | 'cronJobs',
  ids: string[],
): Promise<PreviewItem[]> {
  if (!ids.length) return []
  const table = schema[tableName]
  const nameColumn =
    tableName === 'conversations'
      ? schema.conversations.title
      : tableName === 'agents'
        ? schema.agents.name
        : tableName === 'agentSkills'
          ? schema.agentSkills.name
          : schema.cronJobs.name
  const existing = await db
    .select({ id: table.id, name: nameColumn })
    .from(table)
    .where(inArray(table.id, ids))
  const existingMap = new Map(existing.map((row) => [row.id, row.name]))
  return ids.map(id => ({
    id,
    name: id.slice(0, 12),
    status: existingMap.has(id) ? 'conflict' as const : 'new' as const,
    existingName: existingMap.get(id),
  }))
}

async function checkMemoriesByContent(memories: MemoryExport[]): Promise<PreviewItem[]> {
  if (!memories.length) return []
  const all = await db.select({
    id: schema.projectMemories.id,
    type: schema.projectMemories.type,
    content: schema.projectMemories.content,
  }).from(schema.projectMemories)
  const existingMap = new Map(all.map(m => [`${m.type}:${m.content}`, m.id]))
  return memories.map(m => ({
    id: m.id,
    name: m.content.slice(0, 40),
    status: existingMap.has(`${m.type}:${m.content}`) ? 'conflict' as const : 'new' as const,
  }))
}

async function checkWebhooksByPath(webhooks: WebhookExport[]): Promise<PreviewItem[]> {
  if (!webhooks.length) return []
  const all = await db.select({
    id: schema.webhookSubscriptions.id,
    path: schema.webhookSubscriptions.path,
  }).from(schema.webhookSubscriptions)
  const existingPaths = new Set(all.map(w => w.path))
  return webhooks.map(w => ({
    id: w.id,
    name: w.name,
    status: existingPaths.has(w.path) ? 'conflict' as const : 'new' as const,
  }))
}

// ─── Execute import ───

export async function executeImport(
  pkg: InstancePackage,
  resolutions: ConflictResolution[],
): Promise<ImportResult> {
  const result: ImportResult = { imported: {}, skipped: 0, errors: [] }
  const resolutionMap = new Map(resolutions.map(r => [`${r.type}:${r.id}`, r]))

  for (const agent of pkg.agents) {
    try {
      const key = `agent:${agent.id}`
      const resolution = resolutionMap.get(key)
      if (!resolution || resolution.strategy === 'skip') { result.skipped++; continue }
      const row: AgentInsert = {
        id: agent.id, name: agent.name,
        avatar: agent.avatar, description: agent.description,
        capabilities: agent.capabilities,
        systemPrompt: agent.systemPrompt,
        adapterName: agent.adapterName as AgentInsert['adapterName'],
        modelProvider: agent.modelProvider as AgentInsert['modelProvider'],
        modelId: agent.modelId,
        toolNames: agent.toolNames,
        workspacePathAllowlist: [],
        supportsVision: agent.supportsVision,
        isBuiltin: false, isOrchestrator: false,
        createdAt: Date.now(),
      }
      await db.insert(schema.agents).values(row)
      result.imported.agents = (result.imported.agents ?? 0) + 1
    } catch (err) {
      const message = getErrorMessage(err)
      if (message.includes('UNIQUE constraint')) {
        result.skipped++
      } else {
        result.errors.push({ itemType: 'agent', itemId: agent.id, message })
      }
    }
  }

  for (const skill of pkg.skills) {
    try {
      const key = `skill:${skill.id}`
      const resolution = resolutionMap.get(key)
      if (!resolution || resolution.strategy === 'skip') { result.skipped++; continue }
      const row: AgentSkillInsert = {
        id: skill.id, name: skill.name,
        description: skill.description, content: skill.content,
        triggerKeywords: skill.triggerKeywords,
        tags: skill.tags,
        createdAt: Date.now(), updatedAt: Date.now(),
      }
      await db.insert(schema.agentSkills).values(row)
      result.imported.skills = (result.imported.skills ?? 0) + 1
    } catch (err) {
      const message = getErrorMessage(err)
      if (message.includes('UNIQUE constraint')) {
        result.skipped++
      } else {
        result.errors.push({ itemType: 'skill', itemId: skill.id, message })
      }
    }
  }

  for (const memory of pkg.memories) {
    try {
      const key = `memory:${memory.id}`
      const resolution = resolutionMap.get(key)
      if (!resolution || resolution.strategy === 'skip') { result.skipped++; continue }
      const row: ProjectMemoryInsert = {
        id: memory.id,
        projectId: 'imported',
        type: memory.type,
        content: memory.content,
        source: 'user',
        sourceSessionId: null,
        relevanceScore: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
      await db.insert(schema.projectMemories).values(row)
      result.imported.memories = (result.imported.memories ?? 0) + 1
    } catch (err) {
      const message = getErrorMessage(err)
      if (message.includes('UNIQUE constraint')) {
        result.skipped++
      } else {
        result.errors.push({ itemType: 'memory', itemId: memory.id, message })
      }
    }
  }

  for (const conversation of pkg.conversations) {
    try {
      const key = `conversation:${conversation.id}`
      const resolution = resolutionMap.get(key)
      if (!resolution || resolution.strategy === 'skip') { result.skipped++; continue }
      const now = Date.now()
      const conversationRow: ConversationInsert = {
        id: conversation.id,
        title: conversation.title,
        mode: conversation.mode,
        agentIds: conversation.agentIds,
        createdAt: now,
        updatedAt: now,
      }
      await db.insert(schema.conversations).values(conversationRow)
      result.imported.conversations = (result.imported.conversations ?? 0) + 1

      for (const message of conversation.messages) {
        const messageRow: MessageInsert = {
          id: message.id,
          conversationId: conversation.id,
          role: message.role as MessageInsert['role'],
          parts: message.parts as MessageInsert['parts'],
          status: 'complete',
          createdAt: message.createdAt,
        }
        await db.insert(schema.messages).values(messageRow)
        result.imported.messages = (result.imported.messages ?? 0) + 1
      }
    } catch (err) {
      const message = getErrorMessage(err)
      if (message.includes('UNIQUE constraint')) {
        result.skipped++
      } else {
        result.errors.push({ itemType: 'conversation', itemId: conversation.id, message })
      }
    }
  }

  return result
}
