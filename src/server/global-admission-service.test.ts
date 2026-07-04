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
  createGlobalAdmissionRequest,
  dispatchGlobalAdmissions,
  releaseGlobalAdmissionRequest,
  summarizeGlobalAdmissions,
} from './global-admission-service'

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

describe('global-admission-service', () => {
  it('dispatches queued work fairly across projects', async () => {
    const projectA = await createProject({ name: 'Admission A', goal: 'Share capacity fairly' })
    const projectB = await createProject({ name: 'Admission B', goal: 'Share capacity fairly' })

    const requestA1 = await createGlobalAdmissionRequest({
      projectId: projectA.id,
      scopeType: 'workflow',
      scopeKey: 'planner',
      requesterId: 'run-a1',
      priority: 'P1',
      leaseMs: 60_000,
    })
    await createGlobalAdmissionRequest({
      projectId: projectA.id,
      scopeType: 'workflow',
      scopeKey: 'planner-2',
      requesterId: 'run-a2',
      priority: 'P1',
      leaseMs: 60_000,
    })
    await createGlobalAdmissionRequest({
      projectId: projectB.id,
      scopeType: 'workflow',
      scopeKey: 'planner-b',
      requesterId: 'run-b1',
      priority: 'P1',
      leaseMs: 60_000,
    })

    expect(requestA1.status).toBe('queued')

    const granted = await dispatchGlobalAdmissions({ limit: 2, leaseMs: 60_000 })
    expect(granted).toHaveLength(2)
    expect(new Set(granted.map((request) => request.projectId))).toEqual(new Set([projectA.id, projectB.id]))

    const summary = await summarizeGlobalAdmissions()
    expect(summary.admitted).toBe(2)
    expect(summary.queued).toBe(1)
    expect(summary.activeProjects).toBe(2)
    expect(summary.fairnessSkew).toBe(0)

    const released = await releaseGlobalAdmissionRequest({ id: granted[0].id, reason: 'done' })
    expect(released.status).toBe('released')
    expect((await summarizeGlobalAdmissions()).released).toBe(1)
  })
})
