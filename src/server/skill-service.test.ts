import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import type { AgentSkillRow } from '@/db/schema'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }
type AgentSkillCounterRow = {
  use_count: number
  success_rate: number
  last_used_at: number | null
}

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { deleteSkill, matchSkillsForAgent, recordSkillUse, renderSkillsForPrompt, upsertSkill } from './skill-service'

const TEST_AGENT_ID = 'test_agent_skill_svc'
const TEST_AGENT_ID_2 = 'test_agent_skill_svc_2'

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

function seedAgents() {
  const now = Date.now()
  for (const id of [TEST_AGENT_ID, TEST_AGENT_ID_2]) {
    sqliteMem.prepare(
      `INSERT OR IGNORE INTO agents (id, name, avatar, description, capabilities, system_prompt, adapter_name, tool_names, workspace_path_allowlist, mcp_server_ids, skill_ids, is_builtin, is_orchestrator, supports_vision, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, `Test ${id}`, '', 'test', '[]', '', 'custom', '[]', '[]', '[]', '[]', 0, 0, 0, now)
  }
}

async function insertTestSkill(overrides: Partial<AgentSkillRow> & { agentId?: string | null }): Promise<AgentSkillRow> {
  const now = Date.now()
  const id = `sk_test_${Math.random().toString(36).slice(2, 10)}`
  sqliteMem.prepare(
    `INSERT INTO agent_skills (id, agent_id, name, description, content, trigger_keywords, tags, use_count, success_rate, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    overrides.agentId ?? null,
    overrides.name ?? 'Test Skill',
    overrides.description ?? 'A test skill',
    overrides.content ?? 'Do the thing properly.',
    JSON.stringify(overrides.triggerKeywords ?? ['test']),
    JSON.stringify(overrides.tags ?? []),
    overrides.useCount ?? 0,
    overrides.successRate ?? 0,
    overrides.createdAt ?? now,
    overrides.updatedAt ?? now,
  )
  return {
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
  } as AgentSkillRow
}

function parseAuditMetadata(metadata: string | null): Record<string, unknown> {
  return metadata ? (JSON.parse(metadata) as Record<string, unknown>) : {}
}

beforeEach(() => {
  sqliteMem = new Database(':memory:')
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })
  seedAgents()
})

afterEach(() => {
  sqliteMem.close()
  ;(globalThis as TestGlobal).__testDb = undefined
})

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
    expect(rendered).toContain('<description>Keep release docs and acceptance evidence aligned.</description>')
    expect(rendered).toContain('<guide>Check release summary, acceptance notes, and targeted tests before closing.</guide>')
    expect(rendered).toContain('<skill name="Systematic Debugging">')
    expect(rendered).toContain('<description>Find the root cause before patching.</description>')
    expect(rendered).toContain('<guide>Reproduce, isolate, then fix.</guide>')
    expect(rendered).toContain('</agent_skills>')
  })

  it('returns an empty string when no skills matched', () => {
    expect(renderSkillsForPrompt([])).toBe('')
  })

  it('truncates long content per skill token budget', () => {
    const longContent = 'A'.repeat(5000)
    const rendered = renderSkillsForPrompt([skill({ name: 'Long Guide', content: longContent })])

    expect(rendered).toContain('<agent_skills>')
    // Content inside <guide> should be shorter than original
    const guideStart = rendered.indexOf('<guide>')
    const guideEnd = rendered.indexOf('</guide>')
    const guideContent = rendered.slice(guideStart + 7, guideEnd)
    expect(guideContent.length).toBeLessThan(longContent.length)
  })
})

describe('matchSkillsForAgent', () => {
  it('matches skills by trigger keyword in message', async () => {
    await insertTestSkill({ name: 'Deploy Helper', triggerKeywords: ['deploy', 'publish'], useCount: 10, successRate: 0.9 })
    await insertTestSkill({ name: 'Debug Helper', triggerKeywords: ['debug', 'error'], useCount: 5, successRate: 0.5 })

    const matched = await matchSkillsForAgent(TEST_AGENT_ID, 'Please help me deploy the app')
    expect(matched.length).toBe(1)
    expect(matched[0].name).toBe('Deploy Helper')
  })

  it('matches agent-specific skills only for that agent', async () => {
    await insertTestSkill({ name: 'Agent A Skill', agentId: TEST_AGENT_ID, triggerKeywords: ['build'], useCount: 10, successRate: 0.8 })
    await insertTestSkill({ name: 'Agent B Skill', agentId: TEST_AGENT_ID_2, triggerKeywords: ['build'], useCount: 20, successRate: 0.9 })

    const matched = await matchSkillsForAgent(TEST_AGENT_ID, 'please build something')
    expect(matched.length).toBe(1)
    expect(matched[0].name).toBe('Agent A Skill')
  })

  it('matches global skills (agentId null) for any agent', async () => {
    await insertTestSkill({ name: 'Global Skill', agentId: null, triggerKeywords: ['format'], useCount: 5, successRate: 0.7 })

    const matched = await matchSkillsForAgent('random_agent', 'can you format this code?')
    expect(matched.length).toBe(1)
    expect(matched[0].name).toBe('Global Skill')
  })

  it('returns empty array when no keywords match', async () => {
    await insertTestSkill({ name: 'Python Skill', triggerKeywords: ['python', 'pip'], useCount: 5, successRate: 0.8 })

    const matched = await matchSkillsForAgent(TEST_AGENT_ID, 'write some Java code')
    expect(matched.length).toBe(0)
  })

  it('sorts by useCount * successRate (higher score first)', async () => {
    await insertTestSkill({ name: 'Low', triggerKeywords: ['test'], useCount: 1, successRate: 0.2 })
    await insertTestSkill({ name: 'High', triggerKeywords: ['test'], useCount: 10, successRate: 0.9 })
    await insertTestSkill({ name: 'Mid', triggerKeywords: ['test'], useCount: 5, successRate: 0.5 })

    const matched = await matchSkillsForAgent(TEST_AGENT_ID, 'run a test')
    expect(matched.length).toBe(3)
    expect(matched[0].name).toBe('High')
    expect(matched[1].name).toBe('Mid')
    expect(matched[2].name).toBe('Low')
  })

  it('limits results to at most 3 skills', async () => {
    for (let i = 0; i < 5; i++) {
      await insertTestSkill({ name: `Skill ${i}`, triggerKeywords: ['limit'], useCount: 10 + i, successRate: 0.5 })
    }
    const matched = await matchSkillsForAgent(TEST_AGENT_ID, 'testing limit')
    expect(matched.length).toBeLessThanOrEqual(3)
  })

  it('matches Chinese keywords', async () => {
    await insertTestSkill({ name: '部署助手', triggerKeywords: ['部署', '上线'], useCount: 10, successRate: 0.9 })
    const matched = await matchSkillsForAgent(TEST_AGENT_ID, '请帮我部署到生产环境')
    expect(matched.length).toBe(1)
    expect(matched[0].name).toBe('部署助手')
  })
})

describe('recordSkillUse', () => {
  it('increments useCount and updates successRate on success', async () => {
    const s = await insertTestSkill({ name: 'Record Test', useCount: 5, successRate: 0.8 })
    await recordSkillUse(s.id, true)

    const row = sqliteMem.prepare('SELECT * FROM agent_skills WHERE id = ?').get(s.id) as AgentSkillCounterRow
    expect(row.use_count).toBe(6)
    expect(row.success_rate).toBeGreaterThan(0.8)
    expect(row.last_used_at).not.toBeNull()
  })

  it('decreases successRate on failure', async () => {
    const s = await insertTestSkill({ name: 'Fail Test', useCount: 5, successRate: 0.8 })
    await recordSkillUse(s.id, false)

    const row = sqliteMem.prepare('SELECT * FROM agent_skills WHERE id = ?').get(s.id) as AgentSkillCounterRow
    expect(row.use_count).toBe(6)
    expect(row.success_rate).toBeLessThan(0.8)
  })

  it('does nothing for non-existent skill ID', async () => {
    await expect(recordSkillUse('nonexistent_id', true)).resolves.toBeUndefined()
  })

  it('handles first use (useCount 0) correctly', async () => {
    const s = await insertTestSkill({ name: 'First Use', useCount: 0, successRate: 0 })
    await recordSkillUse(s.id, true)

    const row = sqliteMem.prepare('SELECT * FROM agent_skills WHERE id = ?').get(s.id) as AgentSkillCounterRow
    expect(row.use_count).toBe(1)
    expect(row.success_rate).toBe(1)
  })
})

describe('skill audit coverage', () => {
  it('records a sanitized audit event when creating a skill', async () => {
    const skill = await upsertSkill({
      name: 'Audit Create',
      description: 'Create skill audit coverage',
      content: 'Use this for audit coverage.',
      triggerKeywords: ['audit', 'create'],
      tags: ['audit'],
      agentId: null,
    })

    expect(skill.id).toMatch(/^sk_/)
    const auditRows = await (globalThis as TestGlobal).__testDb!.query.auditEvents.findMany()
    expect(auditRows).toHaveLength(1)
    const metadata = parseAuditMetadata(auditRows[0].metadata)
    expect(metadata.resourceType).toBe('agent-skill')
    expect(metadata.changeSummary).toEqual({
      name: 'Audit Create',
      descriptionLength: 'Create skill audit coverage'.length,
      contentLength: 'Use this for audit coverage.'.length,
      triggerKeywordCount: 2,
      tagCount: 1,
      agentId: null,
    })
  })

  it('records a sanitized audit diff when updating a skill', async () => {
    const skill = await insertTestSkill({
      name: 'Audit Update',
      description: 'Before update',
      content: 'Before content',
      triggerKeywords: ['audit'],
      tags: ['before'],
    })

    await upsertSkill({
      id: skill.id,
      name: 'Audit Update V2',
      description: 'After update',
      content: 'After content',
      triggerKeywords: ['audit', 'update'],
      tags: ['after'],
      agentId: TEST_AGENT_ID,
    })

    const auditRows = await (globalThis as TestGlobal).__testDb!.query.auditEvents.findMany({
      orderBy: (events, { asc }) => [asc(events.eventOrdinal)],
    })
    expect(auditRows).toHaveLength(1)
    const updatedEvent = auditRows.find((row) => row.action === 'updated')
    expect(updatedEvent).toBeTruthy()
    expect(parseAuditMetadata(updatedEvent!.metadata).changeSummary).toEqual({
      name: { before: 'Audit Update', after: 'Audit Update V2' },
      descriptionLength: { before: 'Before update'.length, after: 'After update'.length },
      contentLength: { before: 'Before content'.length, after: 'After content'.length },
      triggerKeywordCount: { before: 1, after: 2 },
      agentId: { before: null, after: TEST_AGENT_ID },
    })
  })

  it('records a sanitized audit event when deleting a skill', async () => {
    const skill = await insertTestSkill({
      name: 'Audit Delete',
      description: 'Delete skill audit coverage',
      content: 'Delete me after audit.',
      triggerKeywords: ['audit', 'delete'],
      tags: ['remove'],
    })

    await deleteSkill(skill.id)

    const auditRows = await (globalThis as TestGlobal).__testDb!.query.auditEvents.findMany({
      orderBy: (events, { asc }) => [asc(events.eventOrdinal)],
    })
    expect(auditRows).toHaveLength(1)
    const deletedEvent = auditRows.find((row) => row.action === 'deleted')
    expect(deletedEvent).toBeTruthy()
    expect(parseAuditMetadata(deletedEvent!.metadata).changeSummary).toEqual({
      name: 'Audit Delete',
      descriptionLength: 'Delete skill audit coverage'.length,
      contentLength: 'Delete me after audit.'.length,
      triggerKeywordCount: 2,
      tagCount: 1,
      agentId: null,
    })
  })
})
