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

import { GET, PATCH, POST } from './route'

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

describe('world-state route', () => {
  it('creates, observes, and reconciles project world state', async () => {
    const project = await createProject({ name: 'World state route', goal: 'Keep state canonical' })
    const ctx = { params: Promise.resolve({ id: project.id }) }

    const empty = await GET(new Request('http://localhost/api/projects/test/world-state'), ctx)
    const emptyBody = (await empty.json()) as {
      summary: { total: number; reconciliationState: string }
      snapshot: { summary: { total: number; reconciliationState: string } }
    }
    expect(emptyBody.summary.total).toBe(0)
    expect(emptyBody.summary.reconciliationState).toBe('clean')
    expect(emptyBody.snapshot.summary.reconciliationState).toBe('clean')

    const createdResponse = await POST(
      new Request('http://localhost/api/projects/test/world-state', {
        method: 'POST',
        body: JSON.stringify({
          subjectType: 'project',
          subjectKey: 'deployment',
          desiredState: {
            stage: 'ready',
            health: 'green',
          },
        }),
      }),
      ctx,
    )
    expect(createdResponse.status).toBe(201)
    const createdBody = (await createdResponse.json()) as {
      item: { reconciliationState: string; version: number }
      reconciliation: { summary: { reconciliationState: string } }
      snapshot: { summary: { reconciliationState: string } }
    }
    expect(createdBody.item.reconciliationState).toBe('desired')
    expect(createdBody.reconciliation.summary.reconciliationState).toBe('needs_review')
    expect(createdBody.snapshot.summary.reconciliationState).toBe('needs_review')

    const observedResponse = await PATCH(
      new Request('http://localhost/api/projects/test/world-state', {
        method: 'PATCH',
        body: JSON.stringify({
          subjectType: 'project',
          subjectKey: 'deployment',
          observedState: {
            stage: 'ready',
            health: 'green',
          },
          expectedVersion: createdBody.item.version,
        }),
      }),
      ctx,
    )
    const observedBody = (await observedResponse.json()) as {
      item: { reconciliationState: string; version: number }
      reconciliation: { summary: { reconciliationState: string } }
      snapshot: { summary: { reconciliationState: string } }
    }
    expect(observedBody.item.reconciliationState).toBe('observed')
    expect(observedBody.reconciliation.summary.reconciliationState).toBe('clean')
    expect(observedBody.snapshot.summary.reconciliationState).toBe('clean')

    const driftedResponse = await PATCH(
      new Request('http://localhost/api/projects/test/world-state', {
        method: 'PATCH',
        body: JSON.stringify({
          subjectType: 'project',
          subjectKey: 'deployment',
          observedState: {
            stage: 'blocked',
            health: 'yellow',
          },
          expectedVersion: observedBody.item.version,
        }),
      }),
      ctx,
    )
    const driftedBody = (await driftedResponse.json()) as {
      item: { reconciliationState: string }
      reconciliation: { summary: { reconciliationState: string; driftedSubjects: string[] } }
      snapshot: { summary: { reconciliationState: string; driftedSubjects: string[] } }
    }
    expect(driftedBody.item.reconciliationState).toBe('drifted')
    expect(driftedBody.reconciliation.summary.reconciliationState).toBe('drifted')
    expect(driftedBody.reconciliation.summary.driftedSubjects).toEqual(['project:deployment'])
    expect(driftedBody.snapshot.summary.reconciliationState).toBe('drifted')
  })
})
