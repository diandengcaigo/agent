/**
 * Project memory service — L3 Application Service for cross-session project knowledge.
 *
 * Stores and retrieves durable facts, decisions, lessons, and conventions
 * associated with a project. Uses Jaccard semantic similarity + keyword
 * match + recency boost for retrieval, injected into agent-runner's
 * buildAdapterInput. Inspired by Rowboat's knowledge graph approach.
 */
import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectMemoryRow } from '@/db/schema'
import { recordAuditEventOn } from '@/server/audit-service'
import {
  buildControlPlaneAuditMetadata,
  summarizeChangedFields,
} from '@/server/control-plane-audit'

const MAX_MEMORIES_PER_PROMPT = 5
const MAX_MEMORY_TOKENS = 1500

/** Tokenize a string for semantic matching */
function tokenize(text: string): string[] {
  return text.toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
}

/** Jaccard similarity between two token sets */
function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  let intersection = 0
  for (const t of a) if (b.has(t)) intersection++
  const union = a.size + b.size - intersection
  return union > 0 ? intersection / union : 0
}

/**
 * Retrieve relevant project memories by keyword search.
 * Scores by: exact source match > content match, with recency bonus.
 */
export async function retrieveRelevantMemories(
  projectId: string,
  query: string,
  limit: number = MAX_MEMORIES_PER_PROMPT,
): Promise<ProjectMemoryRow[]> {
  // Get all memories for this project
  const rows = await db.query.projectMemories.findMany({
    where: eq(schema.projectMemories.projectId, projectId),
    orderBy: [desc(schema.projectMemories.relevanceScore), desc(schema.projectMemories.createdAt)],
  })

  if (rows.length === 0 || !query.trim()) return []

  // Score by semantic similarity (Jaccard) + keyword match + recency
  const queryTokens = new Set(tokenize(query))
  const now = Date.now()
  const DAY_MS = 86400000

  const scored = rows
    .map((m) => {
      let score = 0

      // 1. Jaccard similarity against memory content
      const contentTokens = new Set(tokenize(m.content))
      score += jaccardSimilarity(queryTokens, contentTokens) * 10

      // 2. Exact keyword match bonus
      const lowerQuery = query.toLowerCase()
      const keywords = tokenize(query)
      for (const kw of keywords) {
        if (m.content.toLowerCase().includes(kw)) score += 2
      }

      // 3. Recency bonus (memories from last 7 days get boost)
      const ageDays = (now - m.createdAt) / DAY_MS
      if (ageDays < 7) score += 3
      else if (ageDays < 30) score += 1

      return { memory: m, score }
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)

  // Boost relevance_score for matched memories
  for (const { memory: m } of scored) {
    void db
      .update(schema.projectMemories)
      .set({
        relevanceScore: (m.relevanceScore || 0) + 1,
        updatedAt: Date.now(),
      })
      .where(eq(schema.projectMemories.id, m.id))
      .catch(() => undefined)
  }

  return scored.map((s) => s.memory)
}

/**
 * Serialize memories into XML block for system prompt.
 */
export function renderMemoriesForPrompt(memories: ProjectMemoryRow[]): string {
  if (memories.length === 0) return ''

  const blocks = memories.map((m) => {
    const typeLabel = memoryTypeLabel(m.type)
    const truncated = m.content.slice(0, 300)
    return `  <memory type="${m.type}" source="${m.source}" label="${typeLabel}">${truncated}</memory>`
  })

  const totalChars = blocks.reduce((s, b) => s + b.length, 0)
  const budget = MAX_MEMORY_TOKENS * 2 // rough char estimate
  const final = totalChars > budget
    ? blocks.slice(0, Math.floor(blocks.length * budget / totalChars))
    : blocks

  return [
    '<project_memory>',
    ...final,
    '</project_memory>',
    '',
    '以上是本项目的关键记忆（事实/决策/教训/约定）。优先参考这些信息，避免重复过去的错误。',
  ].join('\n')
}

/**
 * Create or update a project memory.
 */
export async function upsertMemory(
  memory: {
    id?: string
    projectId: string
    type: 'fact' | 'decision' | 'lesson' | 'convention'
    content: string
    source: 'agent' | 'user' | 'retro'
    sourceSessionId?: string
  },
): Promise<ProjectMemoryRow> {
  const now = Date.now()
  return db.transaction((tx) => {
    if (memory.id) {
      const current = tx.select().from(schema.projectMemories).where(eq(schema.projectMemories.id, memory.id)).get()
      if (!current) {
        throw new Error(`Project memory not found: ${memory.id}`)
      }

      tx
        .update(schema.projectMemories)
        .set({
          type: memory.type,
          content: memory.content,
          source: memory.source,
          sourceSessionId: memory.sourceSessionId ?? current.sourceSessionId,
          updatedAt: now,
        })
        .where(eq(schema.projectMemories.id, memory.id))
        .run()

      const updated = tx.select().from(schema.projectMemories).where(eq(schema.projectMemories.id, memory.id)).get()
      if (!updated) {
        throw new Error(`Project memory update succeeded but row missing: ${memory.id}`)
      }

      recordAuditEventOn(tx, {
        entityType: 'control_plane',
        entityId: updated.id,
        action: 'updated',
        actorId: null,
        metadata: buildControlPlaneAuditMetadata({
          resourceType: 'project-memory',
          resourceId: updated.id,
          actorType: 'user',
          result: 'success',
          changeSummary: summarizeChangedFields(
            {
              type: current.type,
              source: current.source,
              sourceSessionId: current.sourceSessionId,
              contentLength: current.content.length,
            },
            {
              type: updated.type,
              source: updated.source,
              sourceSessionId: updated.sourceSessionId,
              contentLength: updated.content.length,
            },
            ['type', 'source', 'sourceSessionId', 'contentLength'],
          ),
        }),
      })

      return updated
    }

    const id = `pm_${Math.random().toString(36).slice(2, 10)}`
    tx.insert(schema.projectMemories).values({
      id,
      projectId: memory.projectId,
      type: memory.type,
      content: memory.content,
      source: memory.source,
      sourceSessionId: memory.sourceSessionId ?? null,
      relevanceScore: 1,
      createdAt: now,
      updatedAt: now,
    }).run()

    const inserted = tx.select().from(schema.projectMemories).where(eq(schema.projectMemories.id, id)).get()
    if (!inserted) {
      throw new Error(`Project memory insert succeeded but row missing: ${id}`)
    }

    recordAuditEventOn(tx, {
      entityType: 'control_plane',
      entityId: inserted.id,
      action: 'created',
      actorId: null,
      metadata: buildControlPlaneAuditMetadata({
        resourceType: 'project-memory',
        resourceId: inserted.id,
        actorType: 'user',
        result: 'success',
        changeSummary: {
          projectId: inserted.projectId,
          type: inserted.type,
          source: inserted.source,
          sourceSessionId: inserted.sourceSessionId,
          contentLength: inserted.content.length,
        },
      }),
    })

    return inserted
  })
}

/**
 * Delete a project memory.
 */
export async function deleteMemory(id: string): Promise<ProjectMemoryRow> {
  return db.transaction((tx) => {
    const current = tx.select().from(schema.projectMemories).where(eq(schema.projectMemories.id, id)).get()
    if (!current) {
      throw new Error(`Project memory not found: ${id}`)
    }

    tx.delete(schema.projectMemories).where(eq(schema.projectMemories.id, id)).run()

    recordAuditEventOn(tx, {
      entityType: 'control_plane',
      entityId: current.id,
      action: 'deleted',
      actorId: null,
      metadata: buildControlPlaneAuditMetadata({
        resourceType: 'project-memory',
        resourceId: current.id,
        actorType: 'user',
        result: 'success',
        changeSummary: {
          projectId: current.projectId,
          type: current.type,
          source: current.source,
          sourceSessionId: current.sourceSessionId,
          contentLength: current.content.length,
        },
      }),
    })

    return current
  })
}

// ─── helpers ──────────────────────────────────────────────

function memoryTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    fact: '事实',
    decision: '决策',
    lesson: '教训',
    convention: '约定',
  }
  return labels[type] ?? type
}
