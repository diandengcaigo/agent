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

import {
  recordWorldObservation,
  reconcileWorldState,
  summarizeWorldState,
  upsertDesiredWorldState,
} from './world-state-service'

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

describe('world-state-service', () => {
  it('reconciles desired, observed, and drifted world state', async () => {
    const project = await createProject({ name: 'World state', goal: 'Keep project state canonical' })

    const desired = await upsertDesiredWorldState(project.id, {
      subjectType: 'project',
      subjectKey: 'release-readiness',
      desiredState: {
        serviceStatus: 'running',
        health: 'green',
      },
    })

    expect(desired.reconciliationState).toBe('desired')
    expect((await reconcileWorldState(project.id)).summary.reconciliationState).toBe('needs_review')

    const observed = await recordWorldObservation(project.id, {
      subjectType: 'project',
      subjectKey: 'release-readiness',
      observedState: {
        serviceStatus: 'running',
        health: 'green',
      },
      expectedVersion: desired.version,
    })

    expect(observed.reconciliationState).toBe('observed')
    const clean = await reconcileWorldState(project.id)
    expect(clean.summary.reconciliationState).toBe('clean')
    expect(clean.summary.observed).toBe(1)

    const drifted = await recordWorldObservation(project.id, {
      subjectType: 'project',
      subjectKey: 'release-readiness',
      observedState: {
        serviceStatus: 'degraded',
        health: 'yellow',
      },
      expectedVersion: observed.version,
    })

    expect(drifted.reconciliationState).toBe('drifted')
    const driftSummary = await summarizeWorldState(project.id)
    expect(driftSummary.reconciliationState).toBe('drifted')
    expect(driftSummary.driftedSubjects).toEqual(['project:release-readiness'])

    const repaired = await upsertDesiredWorldState(project.id, {
      subjectType: 'project',
      subjectKey: 'release-readiness',
      desiredState: {
        serviceStatus: 'degraded',
        health: 'yellow',
      },
      expectedVersion: drifted.version,
    })

    expect(repaired.reconciliationState).toBe('observed')
    expect((await reconcileWorldState(project.id)).summary.reconciliationState).toBe('clean')
  })
})
