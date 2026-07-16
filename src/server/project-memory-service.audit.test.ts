import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { deleteMemory, upsertMemory } from './project-memory-service'

function parseAuditMetadata(metadata: string | null): Record<string, unknown> {
  return metadata ? (JSON.parse(metadata) as Record<string, unknown>) : {}
}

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

describe('project-memory-service audit', () => {
  it('records create, update, and delete audit rows', async () => {
    const created = await upsertMemory({
      projectId: 'project_1',
      type: 'decision',
      content: 'Keep the governance evidence separate from runtime fixes.',
      source: 'user',
      sourceSessionId: 'session_1',
    })

    await upsertMemory({
      id: created.id,
      projectId: 'project_1',
      type: 'lesson',
      content: 'Keep the governance evidence separate from runtime fixes. Updated.',
      source: 'retro',
      sourceSessionId: 'session_2',
    })

    await deleteMemory(created.id)

    const auditRows = await (globalThis as TestGlobal).__testDb!.query.auditEvents.findMany()
    expect(auditRows).toHaveLength(3)
    expect(auditRows.map((row) => row.action)).toEqual(['created', 'updated', 'deleted'])

    const createdMeta = parseAuditMetadata(auditRows[0].metadata)
    expect(createdMeta.resourceType).toBe('project-memory')
    expect(createdMeta.changeSummary).toEqual({
      projectId: 'project_1',
      type: 'decision',
      source: 'user',
      sourceSessionId: 'session_1',
      contentLength: 'Keep the governance evidence separate from runtime fixes.'.length,
    })
  })
})
