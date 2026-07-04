import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createProject } from '@/server/project-service'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { retrieveRelevantMemories, upsertMemory } from './project-memory-service'
import { listProjectMemoryGovernance, summarizeProjectMemoryGovernance, upsertProjectMemoryGovernance } from './memory-governance-service'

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

describe('memory-governance-service', () => {
  it('filters revoked and expired memories out of retrieval', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Memory governance' })
    const active = await upsertMemory({
      projectId: project.id,
      type: 'lesson',
      content: 'Keep gates independent',
      source: 'retro',
    })
    const revoked = await upsertMemory({
      projectId: project.id,
      type: 'lesson',
      content: 'Do not keep this',
      source: 'retro',
    })
    const expired = await upsertMemory({
      projectId: project.id,
      type: 'convention',
      content: 'Temporary rule',
      source: 'retro',
    })

    await upsertProjectMemoryGovernance(project.id, {
      memoryId: revoked.id,
      status: 'REVOKED',
      reason: 'Outdated',
      revokedBy: 'owner-1',
    })
    await upsertProjectMemoryGovernance(project.id, {
      memoryId: expired.id,
      status: 'EXPIRED',
      expiresAt: Date.now() - 1000,
      reason: 'Expired',
    })

    const relevant = await retrieveRelevantMemories(project.id, 'Keep gates independent outdated temporary')
    const summary = await summarizeProjectMemoryGovernance(project.id)

    expect(relevant.map((memory) => memory.id)).toEqual([active.id])
    expect(summary).toMatchObject({ total: 2, active: 0, revoked: 1, expired: 1 })
    await expect(listProjectMemoryGovernance(project.id)).resolves.toHaveLength(2)
  })
})
