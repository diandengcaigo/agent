import Database from 'better-sqlite3'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createProjectTask } from '@/server/paac-task-service'
import { createProject } from '@/server/project-service'
import { AutopilotTriageSnapshotSchema } from '@/shared/roadmap-domain-contracts'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { getAutopilotTriageSnapshot } from './autopilot-triage-service'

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

describe('autopilot-triage-service', () => {
  it('projects failed and expired work into triage issues', async () => {
    const project = await createProject({ name: 'Autopilot', goal: 'Diagnose failed work before repair' })
    const failed = await createProjectTask({ projectId: project.id, title: 'Failed implementation' })
    const expired = await createProjectTask({ projectId: project.id, title: 'Expired running implementation' })
    const now = Date.now()

    await (globalThis as TestGlobal).__testDb!
      .update(schema.projectTasks)
      .set({ status: 'FAILED', updatedAt: now - 10_000 })
      .where(eq(schema.projectTasks.id, failed.id))
      .run()
    await (globalThis as TestGlobal).__testDb!
      .update(schema.projectTasks)
      .set({
        status: 'RUNNING',
        leaseOwner: 'runner-a',
        leaseExpiresAt: now - 5_000,
        updatedAt: now - 5_000,
      })
      .where(eq(schema.projectTasks.id, expired.id))
      .run()

    const snapshot = AutopilotTriageSnapshotSchema.parse(await getAutopilotTriageSnapshot())

    expect(snapshot.summary.issues).toBeGreaterThanOrEqual(2)
    expect(snapshot.issues.map((issue) => issue.classification)).toEqual(
      expect.arrayContaining(['failed_task', 'expired_lease']),
    )
    expect(snapshot.issues.some((issue) => issue.strategy === 'requeue_task')).toBe(true)
    expect(snapshot.issues.some((issue) => issue.strategy === 'release_lease')).toBe(true)
  })
})
