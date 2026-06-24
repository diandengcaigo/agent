/**
 * Project memory service — L3 Application Service for cross-session project knowledge.
 *
 * Stores and retrieves durable facts, decisions, lessons, and conventions
 * associated with a project. Uses FTS5-like text search (LIKE + relevance scoring)
 * for retrieval, injected into agent-runner's buildAdapterInput.
 */
import { desc, eq, or, like } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectMemoryRow } from '@/db/schema'

const MAX_MEMORIES_PER_PROMPT = 5
const MAX_MEMORY_TOKENS = 1500

/**
 * Retrieve relevant project memories by keyword search.
 * Scores by: exact source match > content match, with recency bonus.
 */
export async function retrieveRelevantMemories(
  project_id: string,
  query: string,
  limit: number = MAX_MEMORIES_PER_PROMPT,
): Promise<ProjectMemoryRow[]> {
  // Extract potential keywords from the query (words of 2+ chars)
  const keywords = query
    .toLowerCase()
    .split(/[\s,，。！？、]+/)
    .filter((w) => w.length >= 2)
    .slice(0, 10)

  if (keywords.length === 0) return []

  // Build LIKE conditions for FTS5-like matching
  const conditions = keywords.map((kw) =>
    like(schema.projectMemories.content, `%${kw}%`),
  )

  const rows = await db.query.projectMemories.findMany({
    where: or(eq(schema.projectMemories.project_id, project_id), ...conditions.length ? [
      or(...conditions),
    ] : [eq(schema.projectMemories.project_id, '')]), // fallback
    orderBy: [desc(schema.projectMemories.relevance_score), desc(schema.projectMemories.created_at)],
  })

  // Filter to only the target project
  const matched = rows.filter((r) => r.project_id === project_id).slice(0, limit)

  // Boost relevance_score for matched memories
  for (const m of matched) {
    void db
      .update(schema.projectMemories)
      .set({
        relevance_score: (m.relevance_score || 0) + 1,
        updated_at: Date.now(),
      })
      .where(eq(schema.projectMemories.id, m.id))
      .catch(() => undefined)
  }

  return matched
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
    project_id: string
    type: 'fact' | 'decision' | 'lesson' | 'convention'
    content: string
    source: 'agent' | 'user' | 'retro'
    source_session_id?: string
  },
): Promise<ProjectMemoryRow> {
  const now = Date.now()

  if (memory.id) {
    await db
      .update(schema.projectMemories)
      .set({
        type: memory.type,
        content: memory.content,
        source: memory.source,
        updated_at: now,
      })
      .where(eq(schema.projectMemories.id, memory.id))

    return (await db.query.projectMemories.findFirst({
      where: eq(schema.projectMemories.id, memory.id),
    }))!
  }

  const id = `pm_${Math.random().toString(36).slice(2, 10)}`
  await db.insert(schema.projectMemories).values({
    id,
    project_id: memory.project_id,
    type: memory.type,
    content: memory.content,
    source: memory.source,
    source_session_id: memory.source_session_id ?? null,
    relevance_score: 1,
    created_at: now,
    updated_at: now,
  })

  return (await db.query.projectMemories.findFirst({
    where: eq(schema.projectMemories.id, id),
  }))!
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
