import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { db, schema } from '@/db/client'
import type { AgentSkillRow } from '@/db/schema'

import { matchSkillsForAgent, recordSkillUse, renderSkillsForPrompt } from './skill-service'

const TEST_AGENT_ID = 'test_agent_skill_svc'
const TEST_AGENT_ID_2 = 'test_agent_skill_svc_2'
const TEST_SKILL_IDS: string[] = []

function skill(overrides: Partial<AgentSkillRow>): AgentSkillRow {
  return {
    id: 'sk_test',
    agentId: null,
    name: 'Release Stabilization',
    description: 'Keep release docs and acceptance evidence aligned.',
    content: 'Check release summary, acceptance notes, and targeted tests before closing.',
    triggerKeywords: ['release', 'stabilization'],
    tags: ['release'],
    useCount: 0,
    successRate: 0,
    lastUsedAt: null,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  }
}

async function seedTestAgents() {
  const now = Date.now()
  for (const id of [TEST_AGENT_ID, TEST_AGENT_ID_2]) {
    const exists = await db.query.agents.findFirst({ where: eq(schema.agents.id, id) })
    if (!exists) {
      await db.insert(schema.agents).values({
        id,
        name: `Test Agent ${id}`,
        avatar: '',
        description: 'Test agent for skill tests',
        capabilities: [],
        systemPrompt: '',
        adapterName: 'custom',
        toolNames: [],
        workspacePathAllowlist: [],
        isBuiltin: false,
        isOrchestrator: false,
        supportsVision: false,
        createdAt: now,
      })
    }
  }
}

beforeEach(async () => {
  await seedTestAgents()
})

afterEach(async () => {
  // Clean up test skills
  for (const id of TEST_SKILL_IDS.splice(0)) {
    await db.delete(schema.agentSkills).where(eq(schema.agentSkills.id, id))
  }
  // Clean up by agent IDs
  await db.delete(schema.agentSkills).where(eq(schema.agentSkills.agentId, TEST_AGENT_ID))
  await db.delete(schema.agentSkills).where(eq(schema.agentSkills.agentId, TEST_AGENT_ID_2))
  // Clean up test agents
  await db.delete(schema.agents).where(eq(schema.agents.id, TEST_AGENT_ID))
  await db.delete(schema.agents).where(eq(schema.agents.id, TEST_AGENT_ID_2))
})

async function insertTestSkill(overrides: Partial<AgentSkillRow>): Promise<AgentSkillRow> {
  const now = Date.now()
  const id = `sk_test_${Math.random().toString(36).slice(2, 10)}`
  TEST_SKILL_IDS.push(id)
  const row = {
    id,
    agentId: overrides.agentId ?? null,
    name: overrides.name ?? 'Test Skill',
    description: overrides.description ?? 'A test skill',
    content: overrides.content ?? 'Do the thing properly.',
    triggerKeywords: overrides.triggerKeywords ?? ['test'],
    tags: overrides.tags ?? [],
    useCount: overrides.useCount ?? 0,
    successRate: overrides.successRate ?? 0,
    lastUsedAt: overrides.lastUsedAt ?? null,
    createdAt: overrides.createdAt ?? now,
    updatedAt: overrides.updatedAt ?? now,
  }
  await db.insert(schema.agentSkills).values(row)
  return row as AgentSkillRow
}

describe('renderSkillsForPrompt', () => {
  it('includes matched skill names, descriptions, and guide content', () => {
    const rendered = renderSkillsForPrompt([
      skill({ name: 'Release Stabilization' }),
      skill({
        id: 'sk_debug',
        name: 'Systematic Debugging',
        description: 'Find the root cause before patching.',
        content: 'Reproduce, isolate, then fix.',
      }),
    ])

    expect(rendered).toContain('<agent_skills>')
    expect(rendered).toContain('<skill name="Release Stabilization">')
    expect(rendered).toContain(
      '<description>Keep release docs and acceptance evidence aligned.</description>',
    )
    expect(rendered).toContain(
      '<guide>Check release summary, acceptance notes, and targeted tests before closing.</guide>',
    )
    expect(rendered).toContain('<skill name="Systematic Debugging">')
    expect(rendered).toContain('<description>Find the root cause before patching.</description>')
    expect(rendered).toContain('<guide>Reproduce, isolate, then fix.</guide>')
    expect(rendered).toContain('</agent_skills>')
    expect(rendered).toContain('严格按')
  })

  it('returns an empty string when no skills matched', () => {
    expect(renderSkillsForPrompt([])).toBe('')
  })

  it('truncates long content per skill token budget', () => {
    const longContent = 'A'.repeat(5000)
    const rendered = renderSkillsForPrompt([skill({ id: 'sk_long', name: 'Long Guide', content: longContent })])

    expect(rendered).toContain('<agent_skills>')
    // Content should be shorter than original 5000 chars
    const guideMatch = rendered.match(/<guide>(.*?)<\/guide>/s)
    expect(guideMatch).not.toBeNull()
    expect(guideMatch![1].length).toBeLessThan(longContent.length)
  })
})

describe('matchSkillsForAgent', () => {
  it('matches skills by trigger keyword in message', async () => {
    await insertTestSkill({
      name: 'Deploy Helper',
      triggerKeywords: ['deploy', 'publish', '上线'],
      useCount: 10,
      successRate: 0.9,
    })
    await insertTestSkill({
      name: 'Debug Helper',
      triggerKeywords: ['debug', 'error', 'bug'],
      useCount: 5,
      successRate: 0.5,
    })

    const matched = await matchSkillsForAgent(TEST_AGENT_ID, 'Please help me deploy the app')
    expect(matched.length).toBe(1)
    expect(matched[0].name).toBe('Deploy Helper')
  })

  it('matches agent-specific skills only for that agent', async () => {
    await insertTestSkill({
      name: 'Agent A Skill',
      agentId: TEST_AGENT_ID,
      triggerKeywords: ['build'],
      useCount: 10,
      successRate: 0.8,
    })
    await insertTestSkill({
      name: 'Agent B Skill',
      agentId: TEST_AGENT_ID_2,
      triggerKeywords: ['build'],
      useCount: 20,
      successRate: 0.9,
    })

    const matched = await matchSkillsForAgent(TEST_AGENT_ID, 'please build something')
    // Should only get the skill assigned to TEST_AGENT_ID (no global skills with 'build')
    expect(matched.length).toBe(1)
    expect(matched[0].name).toBe('Agent A Skill')
  })

  it('matches global skills (agentId null) for any agent', async () => {
    await insertTestSkill({
      name: 'Global Skill',
      agentId: null,
      triggerKeywords: ['format'],
      useCount: 5,
      successRate: 0.7,
    })

    const matched = await matchSkillsForAgent('random_agent_123', 'can you format this code?')
    expect(matched.length).toBe(1)
    expect(matched[0].name).toBe('Global Skill')
  })

  it('returns empty array when no keywords match', async () => {
    await insertTestSkill({
      name: 'Python Skill',
      triggerKeywords: ['python', 'pip'],
      useCount: 5,
      successRate: 0.8,
    })

    const matched = await matchSkillsForAgent(TEST_AGENT_ID, 'write some Java code')
    expect(matched.length).toBe(0)
  })

  it('sorts by useCount * successRate (higher score first)', async () => {
    await insertTestSkill({
      name: 'Low Proven',
      triggerKeywords: ['test'],
      useCount: 1,
      successRate: 0.2,
    })
    await insertTestSkill({
      name: 'High Proven',
      triggerKeywords: ['test'],
      useCount: 10,
      successRate: 0.9,
    })
    await insertTestSkill({
      name: 'Medium Proven',
      triggerKeywords: ['test'],
      useCount: 5,
      successRate: 0.5,
    })

    const matched = await matchSkillsForAgent(TEST_AGENT_ID, 'run a test')
    expect(matched.length).toBe(3)
    expect(matched[0].name).toBe('High Proven')
    expect(matched[1].name).toBe('Medium Proven')
    expect(matched[2].name).toBe('Low Proven')
  })

  it('limits results to at most 3 skills', async () => {
    for (let i = 0; i < 5; i++) {
      await insertTestSkill({
        name: `Skill ${i}`,
        triggerKeywords: ['limit'],
        useCount: 10 + i,
        successRate: 0.5,
      })
    }

    const matched = await matchSkillsForAgent(TEST_AGENT_ID, 'testing limit')
    expect(matched.length).toBeLessThanOrEqual(3)
  })

  it('matches Chinese keywords case-insensitively', async () => {
    await insertTestSkill({
      name: '部署助手',
      triggerKeywords: ['部署', '上线'],
      useCount: 10,
      successRate: 0.9,
    })

    const matched = await matchSkillsForAgent(TEST_AGENT_ID, '请帮我部署到生产环境')
    expect(matched.length).toBe(1)
    expect(matched[0].name).toBe('部署助手')
  })
})

describe('recordSkillUse', () => {
  it('increments useCount and updates successRate on success', async () => {
    const s = await insertTestSkill({
      name: 'Record Test',
      useCount: 5,
      successRate: 0.8,
    })

    await recordSkillUse(s.id, true)

    const updated = await db.query.agentSkills.findFirst({
      where: eq(schema.agentSkills.id, s.id),
    })
    expect(updated).not.toBeNull()
    expect(updated!.useCount).toBe(6)
    expect(updated!.successRate).toBeGreaterThan(0.8)
    expect(updated!.lastUsedAt).not.toBeNull()
    expect(updated!.lastUsedAt!).toBeGreaterThan(0)
  })

  it('decreases successRate on failure', async () => {
    const s = await insertTestSkill({
      name: 'Record Fail Test',
      useCount: 5,
      successRate: 0.8,
    })

    await recordSkillUse(s.id, false)

    const updated = await db.query.agentSkills.findFirst({
      where: eq(schema.agentSkills.id, s.id),
    })
    expect(updated).not.toBeNull()
    expect(updated!.useCount).toBe(6)
    expect(updated!.successRate).toBeLessThan(0.8)
  })

  it('does nothing for non-existent skill ID', async () => {
    await expect(recordSkillUse('nonexistent_id', true)).resolves.toBeUndefined()
  })

  it('handles first use (useCount 0) correctly', async () => {
    const s = await insertTestSkill({
      name: 'First Use Test',
      useCount: 0,
      successRate: 0,
    })

    await recordSkillUse(s.id, true)

    const updated = await db.query.agentSkills.findFirst({
      where: eq(schema.agentSkills.id, s.id),
    })
    expect(updated).not.toBeNull()
    expect(updated!.useCount).toBe(1)
    expect(updated!.successRate).toBe(1)
  })
})
