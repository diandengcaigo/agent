/**
 * Skill service — L3 Application Service for agent skill matching and injection.
 *
 * Cross-references agent_skills DB table with user messages to find
 * relevant procedural guides and inject them into the agent's system prompt.
 */
import { desc, eq, isNull, or } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { AgentSkillRow } from '@/db/schema'
import { recordAuditEventOn } from '@/server/audit-service'
import { buildControlPlaneAuditMetadata, summarizeChangedFields } from '@/server/control-plane-audit'

const MAX_SKILLS_PER_PROMPT = 3
const MAX_SKILL_TOKENS = 2000
type SkillDatabase = Pick<typeof db, 'select' | 'insert' | 'update' | 'delete' | 'query'>

/**
 * Match agent skills based on user message keywords.
 * Returns up to MAX_SKILLS_PER_PROMPT skills sorted by use_count * success_rate.
 * Supports agent-specific skills AND global skills (agent_id IS NULL).
 */
export async function matchSkillsForAgent(
  agentId: string,
  message: string,
): Promise<AgentSkillRow[]> {
  // Get all skills for this agent + global skills
  const rows = await db.query.agentSkills.findMany({
    where: or(
      eq(schema.agentSkills.agentId, agentId),
      isNull(schema.agentSkills.agentId),
    ),
    orderBy: [desc(schema.agentSkills.useCount)],
  })

  // Filter by keyword match
  const lowerMessage = message.toLowerCase()
  const matched = rows.filter((skill) => {
    const keywords = skill.triggerKeywords ?? []
    return keywords.some((kw) => lowerMessage.includes(kw.toLowerCase()))
  })

  // Sort by use_count * success_rate (higher = more proven)
  matched.sort((a, b) => {
    const scoreA = a.useCount * (a.successRate || 0)
    const scoreB = b.useCount * (b.successRate || 0)
    return scoreB - scoreA
  })

  return matched.slice(0, MAX_SKILLS_PER_PROMPT)
}

/**
 * Serialize matched skills into an XML block for system prompt injection.
 * Output format matches existing buildWorkspaceContextBlock() style.
 */
export function renderSkillsForPrompt(skills: AgentSkillRow[]): string {
  if (skills.length === 0) return ''

  const blocks = skills.map((skill) => {
    const truncated = truncateToTokens(skill.content, Math.floor(MAX_SKILL_TOKENS / skills.length))
    return [
      `  <skill name="${skill.name}">`,
      `    <description>${skill.description}</description>`,
      `    <guide>${truncated}</guide>`,
      `  </skill>`,
    ].join('\n')
  })

  return [
    '<agent_skills>',
    ...blocks,
    '</agent_skills>',
    '',
    '以上是你的专家技能手册。当用户请求匹配的技能时，严格按照手册步骤执行。如果手册中的步骤不适用于当前情况，优先按手册但可以适度灵活调整。',
  ].join('\n')
}

/**
 * Record a skill usage event, updating use_count and success_rate.
 * Called by AgentRunner after a message completes.
 */
export async function recordSkillUse(
  skillId: string,
  success: boolean,
): Promise<void> {
  const skill = await db.query.agentSkills.findFirst({
    where: eq(schema.agentSkills.id, skillId),
  })
  if (!skill) return

  const newCount = (skill.useCount || 0) + 1
  const oldSuccess = skill.successRate || 0
  const newSuccess = (oldSuccess * (newCount - 1) + (success ? 1 : 0)) / newCount

  await db
    .update(schema.agentSkills)
    .set({
      useCount: newCount,
      successRate: Math.round(newSuccess * 100) / 100,
      lastUsedAt: Date.now(),
      updatedAt: Date.now(),
    })
    .where(eq(schema.agentSkills.id, skillId))
}

/**
 * Upsert a skill (used by agent-skill-editor API route).
 */
export async function upsertSkill(
  skill: Omit<AgentSkillRow, 'id' | 'useCount' | 'successRate' | 'lastUsedAt' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<AgentSkillRow> {
  return db.transaction((tx) => upsertSkillOn(tx, skill))
}

export function upsertSkillOn(
  database: SkillDatabase,
  skill: Omit<AgentSkillRow, 'id' | 'useCount' | 'successRate' | 'lastUsedAt' | 'createdAt' | 'updatedAt'> & { id?: string },
): AgentSkillRow {
  const now = Date.now()

  if (skill.id) {
    const current = database.select().from(schema.agentSkills).where(eq(schema.agentSkills.id, skill.id)).get()
    if (!current) {
      throw new Error(`Agent skill not found: ${skill.id}`)
    }

    database
      .update(schema.agentSkills)
      .set({
        name: skill.name,
        description: skill.description,
        content: skill.content,
        triggerKeywords: skill.triggerKeywords,
        tags: skill.tags,
        agentId: skill.agentId,
        updatedAt: now,
      })
      .where(eq(schema.agentSkills.id, skill.id))
      .run()

    const updated = database.select().from(schema.agentSkills).where(eq(schema.agentSkills.id, skill.id)).get()
    if (!updated) {
      throw new Error(`Agent skill update succeeded but row missing: ${skill.id}`)
    }

    recordAuditEventOn(database, {
      entityType: 'control_plane',
      entityId: updated.id,
      action: 'updated',
      actorId: null,
      metadata: buildControlPlaneAuditMetadata({
        resourceType: 'agent-skill',
        resourceId: updated.id,
        actorType: 'user',
        result: 'success',
        changeSummary: summarizeChangedFields(
          summarizeSkillSnapshot(current),
          summarizeSkillSnapshot(updated),
          ['name', 'descriptionLength', 'contentLength', 'triggerKeywordCount', 'tagCount', 'agentId'],
        ),
      }),
    })

    return updated
  }

  const id = `sk_${nanoidSuffix()}`
  database.insert(schema.agentSkills).values({
    id,
    agentId: skill.agentId,
    name: skill.name,
    description: skill.description,
    content: skill.content,
    triggerKeywords: skill.triggerKeywords ?? [],
    tags: skill.tags ?? [],
    useCount: 0,
    successRate: 0,
    createdAt: now,
    updatedAt: now,
  }).run()

  const inserted = database.select().from(schema.agentSkills).where(eq(schema.agentSkills.id, id)).get()
  if (!inserted) {
    throw new Error(`Agent skill insert succeeded but row missing: ${id}`)
  }

  recordAuditEventOn(database, {
    entityType: 'control_plane',
    entityId: inserted.id,
    action: 'created',
    actorId: null,
    metadata: buildControlPlaneAuditMetadata({
      resourceType: 'agent-skill',
      resourceId: inserted.id,
      actorType: 'user',
      result: 'success',
      changeSummary: summarizeSkillSnapshot(inserted),
    }),
  })

  return inserted
}

export async function deleteSkill(id: string): Promise<AgentSkillRow> {
  return db.transaction((tx) => deleteSkillOn(tx, id))
}

export function deleteSkillOn(database: SkillDatabase, id: string): AgentSkillRow {
  const current = database.select().from(schema.agentSkills).where(eq(schema.agentSkills.id, id)).get()
  if (!current) {
    throw new Error(`Agent skill not found: ${id}`)
  }

  database
    .delete(schema.agentSkills)
    .where(eq(schema.agentSkills.id, id))
    .run()

  recordAuditEventOn(database, {
    entityType: 'control_plane',
    entityId: current.id,
    action: 'deleted',
    actorId: null,
    metadata: buildControlPlaneAuditMetadata({
      resourceType: 'agent-skill',
      resourceId: current.id,
      actorType: 'user',
      result: 'success',
      changeSummary: summarizeSkillSnapshot(current),
    }),
  })

  return current
}

// ─── internal helpers ─────────────────────────────────────────

function summarizeSkillSnapshot(skill: Pick<AgentSkillRow, 'name' | 'description' | 'content' | 'triggerKeywords' | 'tags' | 'agentId'>) {
  return {
    name: skill.name,
    descriptionLength: skill.description.length,
    contentLength: skill.content.length,
    triggerKeywordCount: skill.triggerKeywords.length,
    tagCount: skill.tags.length,
    agentId: skill.agentId,
  }
}

function truncateToTokens(text: string, maxTokens: number): string {
  // Rough estimate: 1 token ≈ 2 chars for Chinese, 4 chars for English
  // Conservative: 2 chars per token
  const maxChars = maxTokens * 2
  if (text.length <= maxChars) return text
  return text.slice(0, maxChars - 20) + '\n\n[内容过长，已截断]'
}

function nanoidSuffix(): string {
  return Math.random().toString(36).slice(2, 10)
}
