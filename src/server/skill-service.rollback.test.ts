import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import type { AgentSkillRow } from '@/db/schema'

vi.mock('@/server/audit-service', () => ({
  recordAuditEventOn: () => {
    throw new Error('audit failed')
  },
}))

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { upsertSkill } from './skill-service'

beforeEach(() => {
  sqliteMem = new Database(':memory:')
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })
})

afterEach(() => {
  sqliteMem.close()
  ;(globalThis as TestGlobal).__testDb = undefined
})

describe('skill-service transaction rollback', () => {
  it('rolls back a skill insert when audit persistence fails', async () => {
    await expect(
      upsertSkill({
        name: 'Rollback Skill',
        description: 'Should not persist when audit fails',
        content: 'This row must roll back.',
        triggerKeywords: ['rollback'],
        tags: ['audit'],
        agentId: null,
      } as Omit<AgentSkillRow, 'id' | 'useCount' | 'successRate' | 'lastUsedAt' | 'createdAt' | 'updatedAt'>),
    ).rejects.toThrow('audit failed')

    const rows = sqliteMem.prepare('SELECT COUNT(*) AS count FROM agent_skills WHERE name = ?').get('Rollback Skill') as { count: number }
    expect(rows.count).toBe(0)
  })
})
