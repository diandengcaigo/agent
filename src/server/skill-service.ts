/**
 * Skill service — L3 Application Service for agent skill matching and injection.
 *
 * Cross-references agent_skills DB table with user messages to find
 * relevant procedural guides and inject them into the agent's system prompt.
 */
import { and, desc, eq, isNull, or, sql } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { AgentSkillRow } from '@/db/schema'

const MAX_SKILLS_PER_PROMPT = 3
const MAX_SKILL_TOKENS = 2000

/**
 * Match agent skills based on user message keywords.
 * Returns up to MAX_SKILLS_PER_PROMPT skills sorted by use_count * success_rate.
 * Supports agent-specific skills AND global skills (agent_id IS NULL).
 */
export async function matchSkillsForAgent(
  agent_id: string,
  message: string,
): Promise<AgentSkillRow[]> {
  // Get all skills for this agent + global skills
  const rows = await db.query.agentSkills.findMany({
    where: or(
      eq(schema.agentSkills.agent_id, agent_id),
      isNull(schema.agentSkills.agent_id),
    ),
    orderBy: [desc(schema.agentSkills.use_count)],
  })

  // Filter by keyword match
  const lowerMessage = message.toLowerCase()
  const matched = rows.filter((skill) => {
    const keywords = (skill.trigger_keywords as string[]) ?? []
    return keywords.some((kw) => lowerMessage.includes(kw.toLowerCase()))
  })

  // Sort by use_count * success_rate (higher = more proven)
  matched.sort((a, b) => {
    const scoreA = a.use_count * (a.success_rate || 0)
    const scoreB = b.use_count * (b.success_rate || 0)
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

  const blocks = skills.map((skill, i) => {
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
  skill_id: string,
  success: boolean,
): Promise<void> {
  const skill = await db.query.agentSkills.findFirst({
    where: eq(schema.agentSkills.id, skill_id),
  })
  if (!skill) return

  const newCount = (skill.use_count || 0) + 1
  const oldSuccess = skill.success_rate || 0
  const newSuccess = (oldSuccess * (newCount - 1) + (success ? 1 : 0)) / newCount

  await db
    .update(schema.agentSkills)
    .set({
      use_count: newCount,
      success_rate: Math.round(newSuccess * 100) / 100,
      last_used_at: Date.now(),
      updated_at: Date.now(),
    })
    .where(eq(schema.agentSkills.id, skill_id))
}

/**
 * Upsert a skill (used by agent-skill-editor API route).
 */
export async function upsertSkill(
  skill: Omit<AgentSkillRow, 'id' | 'use_count' | 'success_rate' | 'last_used_at' | 'created_at' | 'updated_at'> & { id?: string },
): Promise<AgentSkillRow> {
  const now = Date.now()

  if (skill.id) {
    // Update existing
    await db
      .update(schema.agentSkills)
      .set({
        name: skill.name,
        description: skill.description,
        content: skill.content,
        trigger_keywords: skill.trigger_keywords,
        tags: skill.tags,
        agent_id: skill.agent_id,
        updated_at: now,
      })
      .where(eq(schema.agentSkills.id, skill.id))
    return (await db.query.agentSkills.findFirst({
      where: eq(schema.agentSkills.id, skill.id),
    }))!
  }

  // Create new
  const id = `sk_${nanoidSuffix()}`
  await db.insert(schema.agentSkills).values({
    id,
    agent_id: skill.agent_id,
    name: skill.name,
    description: skill.description,
    content: skill.content,
    trigger_keywords: skill.trigger_keywords ?? [],
    tags: skill.tags ?? [],
    use_count: 0,
    success_rate: 0,
    created_at: now,
    updated_at: now,
  })
  return (await db.query.agentSkills.findFirst({
    where: eq(schema.agentSkills.id, id),
  }))!
}

// ─── internal helpers ─────────────────────────────────────────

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
