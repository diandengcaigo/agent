import { eq, inArray, and } from 'drizzle-orm'
import { db, schema } from '@/db/client'
import type { InstancePackage, ImportResult, ConflictResolution } from '@/server/instance-export-service'
import { ARCHIVE_VERSION, MAX_ARCHIVE_SIZE } from '@/server/instance-export-service'
import { genId } from '@/server/ids'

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

// ─── Unpack ───

export function unpackArchive(buffer: Buffer): InstancePackage {
  const { gunzipSync } = require('zlib')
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
      checkConflicts('agents', pkg.agents.map(a => a.id), 'name'),
      checkConflicts('agentSkills', pkg.skills.map(s => s.id), 'name'),
      checkMemoriesByContent(pkg.memories),
      checkConflicts('cronJobs', pkg.cronJobs.map(c => c.id), 'name'),
      checkWebhooksByPath(pkg.webhooks),
      checkConflicts('conversations', pkg.conversations.map(c => c.id), 'title'),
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
  nameField: string,
): Promise<PreviewItem[]> {
  if (!ids.length) return []
  const table = schema[tableName]
  const existing = await db
    .select({ id: table.id, name: (table as any)[nameField] })
    .from(table)
    .where(inArray(table.id, ids))
  const existingMap = new Map(existing.map((r: any) => [r.id, r.name]))
  return ids.map(id => ({
    id,
    name: id.slice(0, 12),
    status: existingMap.has(id) ? 'conflict' as const : 'new' as const,
    existingName: existingMap.get(id),
  }))
}

async function checkMemoriesByContent(memories: ImportPreview['memories']): Promise<PreviewItem[]> {
  if (!memories.length) return []
  const all = await db.select({
    id: schema.projectMemories.id,
    type: schema.projectMemories.type,
    content: schema.projectMemories.content,
  }).from(schema.projectMemories)
  const existingMap = new Map(all.map(m => [`${m.type}:${m.content}`, m.id]))
  return memories.map(m => ({
    id: m.id,
    name: m.name,
    status: existingMap.has(`${(m as any).type}:${(m as any).content}`) ? 'conflict' as const : 'new' as const,
  }))
}

async function checkWebhooksByPath(webhooks: ImportPreview['webhooks']): Promise<PreviewItem[]> {
  if (!webhooks.length) return []
  const all = await db.select({
    id: schema.webhookSubscriptions.id,
    path: schema.webhookSubscriptions.path,
  }).from(schema.webhookSubscriptions)
  const existingPaths = new Set(all.map(w => w.path))
  return webhooks.map(w => ({
    id: w.id,
    name: w.name,
    status: existingPaths.has((w as any).path) ? 'conflict' as const : 'new' as const,
  }))
}

// ─── Execute import ───

export async function executeImport(
  pkg: InstancePackage,
  resolutions: ConflictResolution[],
): Promise<ImportResult> {
  const result: ImportResult = { imported: {}, skipped: 0, errors: [] }
  const resolutionMap = new Map(resolutions.map(r => [r.id, `${r.type}:${r.id}`]))

  for (const agent of pkg.agents) {
    try {
      const key = `agent:${agent.id}`
      if (!resolutionMap.has(key)) { result.skipped++; continue }
      await db.insert(schema.agents).values({
        id: agent.id, name: agent.name,
        avatar: agent.avatar, description: agent.description,
        capabilities: agent.capabilities as any,
        systemPrompt: agent.systemPrompt,
        adapterName: agent.adapterName as any,
        modelProvider: agent.modelProvider,
        modelId: agent.modelId,
        toolNames: agent.toolNames as any,
        workspacePathAllowlist: [] as any,
        supportsVision: agent.supportsVision,
        isBuiltin: false, isOrchestrator: false,
        createdAt: Date.now(), updatedAt: Date.now(),
      } as any)
      result.imported.agents = (result.imported.agents ?? 0) + 1
    } catch (err: any) {
      if (err.message?.includes('UNIQUE constraint')) {
        result.skipped++
      } else {
        result.errors.push({ itemType: 'agent', itemId: agent.id, message: err.message })
      }
    }
  }

  for (const skill of pkg.skills) {
    try {
      const key = `skill:${skill.id}`
      if (!resolutionMap.has(key)) { result.skipped++; continue }
      await db.insert(schema.agentSkills).values({
        id: skill.id, name: skill.name,
        description: skill.description, content: skill.content,
        triggerKeywords: skill.triggerKeywords as any,
        tags: skill.tags as any,
        isBuiltin: false,
        createdAt: Date.now(), updatedAt: Date.now(),
      } as any)
      result.imported.skills = (result.imported.skills ?? 0) + 1
    } catch (err: any) {
      if (err.message?.includes('UNIQUE constraint')) {
        result.skipped++
      } else {
        result.errors.push({ itemType: 'skill', itemId: skill.id, message: err.message })
      }
    }
  }

  return result
}
