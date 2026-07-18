import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createProject } from '@/server/project-service'
import { CapabilityCardSchema } from '@/shared/roadmap-domain-contracts'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { getProjectCapabilityIndex } from './project-capability-service'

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

describe('project-capability-service', () => {
  it('projects existing draft and registered tools into capability cards', async () => {
    const project = await createProject({ name: 'WP4', goal: 'Index reusable capabilities' })

    const index = await getProjectCapabilityIndex(project.id)

    expect(index.sourceSummary.draftCount).toBe(1)
    expect(index.sourceSummary.toolCount).toBeGreaterThan(5)
    expect(index.cards.map((card) => CapabilityCardSchema.parse(card))).toHaveLength(index.cards.length)
    expect(index.cards.some((card) => card.id.startsWith('agent-draft:'))).toBe(true)
    expect(index.cards.some((card) => card.id === 'tool:fs_read')).toBe(true)
  })
})
