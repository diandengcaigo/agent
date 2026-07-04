import { eq, inArray } from 'drizzle-orm'
import { db, schema } from '@/db/client'
import { AppError } from '@/server/app-error'
import { gunzipSync } from 'zlib'
import { newId } from '@/server/ids'
import type {
  AgentInsert,
  AgentSkillInsert,
  ArtifactInsert,
  ConversationInsert,
  CronJobInsert,
  MessageInsert,
  ProjectMemoryInsert,
  WebhookSubscriptionInsert,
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

export class InstanceImportServiceError extends AppError {}

export interface PreviewItem {
  id: string; name: string
  status: 'new' | 'conflict'
  existingName?: string
  conflictReason?: 'id' | 'content' | 'path'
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

function isUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    ((err as { code?: unknown }).code === 'SQLITE_CONSTRAINT_UNIQUE' ||
      (err as { code?: unknown }).code === 'SQLITE_CONSTRAINT')
  )
}

type ImportEntity = 'agent' | 'skill' | 'memory' | 'conversation' | 'cron' | 'webhook' | 'artifact'

async function deleteExisting(type: ImportEntity, id: string): Promise<void> {
  switch (type) {
    case 'agent':
      await db.delete(schema.agents).where(eq(schema.agents.id, id))
      return
    case 'skill':
      await db.delete(schema.agentSkills).where(eq(schema.agentSkills.id, id))
      return
    case 'memory':
      await db.delete(schema.projectMemories).where(eq(schema.projectMemories.id, id))
      return
    case 'conversation':
      await db.delete(schema.conversations).where(eq(schema.conversations.id, id))
      return
    case 'cron':
      await db.delete(schema.cronJobs).where(eq(schema.cronJobs.id, id))
      return
    case 'webhook':
      await db.delete(schema.webhookSubscriptions).where(eq(schema.webhookSubscriptions.id, id))
      return
    case 'artifact':
      await db.delete(schema.artifacts).where(eq(schema.artifacts.id, id))
      return
  }
}

function renamedId(type: ImportEntity): string {
  const prefixes: Record<ImportEntity, string> = {
    agent: 'ag',
    skill: 'sk',
    memory: 'pm',
    conversation: 'conv',
    cron: 'cron',
    webhook: 'wh',
    artifact: 'art',
  }
  return newId(prefixes[type])
}

// ─── Unpack ───

export function unpackArchive(buffer: Buffer): InstancePackage {
  const data = gunzipSync(buffer)
  if (data.length > MAX_ARCHIVE_SIZE * 2) {
    throw new InstanceImportServiceError('Archive too large after decompression', 'INSTANCE_IMPORT_ARCHIVE_TOO_LARGE', 413)
  }
  const pkg = JSON.parse(data.toString('utf8')) as InstancePackage
  if (!pkg.manifest || pkg.manifest.version !== ARCHIVE_VERSION) {
    throw new InstanceImportServiceError(
      `Unsupported archive version: ${pkg.manifest?.version ?? 'unknown'}`,
      'INSTANCE_IMPORT_UNSUPPORTED_ARCHIVE_VERSION',
      400,
    )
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
  return ids.map(id => {
    const hasConflict = existingMap.has(id)
    return {
      id,
      name: id.slice(0, 12),
      status: hasConflict ? 'conflict' as const : 'new' as const,
      existingName: existingMap.get(id),
      conflictReason: hasConflict ? 'id' as const : undefined,
    }
  })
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
    existingName: existingMap.get(`${m.type}:${m.content}`),
    conflictReason: existingMap.has(`${m.type}:${m.content}`) ? 'content' as const : undefined,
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
    conflictReason: existingPaths.has(w.path) ? 'path' as const : undefined,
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
      const id = resolution.strategy === 'rename' ? renamedId('agent') : agent.id
      const name = resolution.strategy === 'rename' && resolution.newName ? resolution.newName : agent.name
      if (resolution.strategy === 'overwrite') {
        await deleteExisting('agent', agent.id)
      }
      const row: AgentInsert = {
        id, name,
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
      if (isUniqueConstraintError(err)) {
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
      const id = resolution.strategy === 'rename' ? renamedId('skill') : skill.id
      const name = resolution.strategy === 'rename' && resolution.newName ? resolution.newName : skill.name
      if (resolution.strategy === 'overwrite') {
        await deleteExisting('skill', skill.id)
      }
      const row: AgentSkillInsert = {
        id, name,
        description: skill.description, content: skill.content,
        triggerKeywords: skill.triggerKeywords,
        tags: skill.tags,
        createdAt: Date.now(), updatedAt: Date.now(),
      }
      await db.insert(schema.agentSkills).values(row)
      result.imported.skills = (result.imported.skills ?? 0) + 1
    } catch (err) {
      const message = getErrorMessage(err)
      if (isUniqueConstraintError(err)) {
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
      const id = resolution.strategy === 'rename' ? renamedId('memory') : memory.id
      if (resolution.strategy === 'overwrite') {
        await deleteExisting('memory', memory.id)
      }
      const row: ProjectMemoryInsert = {
        id,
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
      if (isUniqueConstraintError(err)) {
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
      const id = resolution.strategy === 'rename' ? renamedId('conversation') : conversation.id
      const title = resolution.strategy === 'rename' && resolution.newName ? resolution.newName : conversation.title
      if (resolution.strategy === 'overwrite') {
        await deleteExisting('conversation', conversation.id)
      }
      const conversationRow: ConversationInsert = {
        id,
        title,
        mode: conversation.mode,
        agentIds: conversation.agentIds,
        createdAt: now,
        updatedAt: now,
      }
      await db.insert(schema.conversations).values(conversationRow)
      result.imported.conversations = (result.imported.conversations ?? 0) + 1

      for (const message of conversation.messages) {
        const messageRow: MessageInsert = {
          id: resolution.strategy === 'rename' ? newId('msg') : message.id,
          conversationId: id,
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
      if (isUniqueConstraintError(err)) {
        result.skipped++
      } else {
        result.errors.push({ itemType: 'conversation', itemId: conversation.id, message })
      }
    }
  }

  for (const cronJob of pkg.cronJobs) {
    try {
      const key = `cron:${cronJob.id}`
      const resolution = resolutionMap.get(key)
      if (!resolution || resolution.strategy === 'skip') { result.skipped++; continue }
      const now = Date.now()
      const id = resolution.strategy === 'rename' ? renamedId('cron') : cronJob.id
      const name = resolution.strategy === 'rename' && resolution.newName ? resolution.newName : cronJob.name
      if (resolution.strategy === 'overwrite') {
        await deleteExisting('cron', cronJob.id)
      }
      const row: CronJobInsert = {
        id,
        name,
        schedule: cronJob.schedule,
        prompt: cronJob.prompt,
        skillIds: cronJob.skillIds,
        agentId: cronJob.agentId,
        conversationId: cronJob.conversationId,
        enabled: cronJob.enabled,
        lastRunAt: cronJob.lastRunAt,
        lastRunStatus: cronJob.lastRunStatus,
        nextRunAt: cronJob.nextRunAt,
        createdAt: now,
        updatedAt: now,
      }
      await db.insert(schema.cronJobs).values(row)
      result.imported.cronJobs = (result.imported.cronJobs ?? 0) + 1
    } catch (err) {
      const message = getErrorMessage(err)
      if (isUniqueConstraintError(err)) {
        result.skipped++
      } else {
        result.errors.push({ itemType: 'cron', itemId: cronJob.id, message })
      }
    }
  }

  for (const webhook of pkg.webhooks) {
    try {
      const key = `webhook:${webhook.id}`
      const resolution = resolutionMap.get(key)
      if (!resolution || resolution.strategy === 'skip') { result.skipped++; continue }
      const id = resolution.strategy === 'rename' ? renamedId('webhook') : webhook.id
      const name = resolution.strategy === 'rename' && resolution.newName ? resolution.newName : webhook.name
      if (resolution.strategy === 'overwrite') {
        await deleteExisting('webhook', webhook.id)
      }
      const row: WebhookSubscriptionInsert = {
        id,
        name,
        path: webhook.path,
        secret: webhook.secret,
        prompt: webhook.prompt,
        skillIds: webhook.skillIds,
        agentId: webhook.agentId,
        conversationId: webhook.conversationId,
        enabled: webhook.enabled,
        createdAt: Date.now(),
      }
      await db.insert(schema.webhookSubscriptions).values(row)
      result.imported.webhooks = (result.imported.webhooks ?? 0) + 1
    } catch (err) {
      const message = getErrorMessage(err)
      if (isUniqueConstraintError(err)) {
        result.skipped++
      } else {
        result.errors.push({ itemType: 'webhook', itemId: webhook.id, message })
      }
    }
  }

  for (const artifact of pkg.artifacts) {
    try {
      const key = `artifact:${artifact.id}`
      const resolution = resolutionMap.get(key)
      if (!resolution || resolution.strategy === 'skip') { result.skipped++; continue }
      const id = resolution.strategy === 'rename' ? renamedId('artifact') : artifact.id
      const title = resolution.strategy === 'rename' && resolution.newName ? resolution.newName : artifact.name
      if (resolution.strategy === 'overwrite') {
        await deleteExisting('artifact', artifact.id)
      }
      const row: ArtifactInsert = {
        id,
        conversationId: artifact.conversationId,
        type: artifact.type as ArtifactInsert['type'],
        title,
        content: JSON.parse(artifact.content) as ArtifactInsert['content'],
        version: artifact.version,
        parentArtifactId: artifact.parentArtifactId,
        createdByAgentId: artifact.createdByAgentId,
        createdAt: artifact.createdAt,
      }
      await db.insert(schema.artifacts).values(row)
      result.imported.artifacts = (result.imported.artifacts ?? 0) + 1
    } catch (err) {
      const message = getErrorMessage(err)
      if (isUniqueConstraintError(err)) {
        result.skipped++
      } else {
        result.errors.push({ itemType: 'artifact', itemId: artifact.id, message })
      }
    }
  }

  return result
}
