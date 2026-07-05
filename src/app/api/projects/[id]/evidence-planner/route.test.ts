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

import { GET } from './route'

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

describe('evidence planner route', () => {
  it('returns a prioritized evidence plan for the project', async () => {
    const project = await createProject({ name: 'Planner route', goal: 'Resolve uncertainty early' })
    const ctx = { params: Promise.resolve({ id: project.id }) }

    const response = await GET(new Request('http://localhost/api/projects/test/evidence-planner'), ctx)
    expect(response.status).toBe(200)
    const body = (await response.json()) as {
      summary: { totalActions: number; plannerState: string }
      actions: { kind: string }[]
      snapshot: { summary: { totalActions: number; plannerState: string } }
    }
    expect(body.summary.totalActions).toBe(0)
    expect(body.summary.plannerState).toBe('idle')
    expect(body.actions).toEqual([])
    expect(body.snapshot.summary.totalActions).toBe(0)
  })
})
