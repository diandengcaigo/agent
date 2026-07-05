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

import { createProjectTask } from './paac-task-service'
import { createProjectApproval } from './paac-approval-service'
import { runPaacReleaseRun } from './paac-release-run'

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

describe('paac-release-run', () => {
  it('composes acceptance and dossier into a single release run', async () => {
    const project = await createProject({ name: 'Release run', goal: 'Unify PAAC release actions' })
    const task = await createProjectTask({ projectId: project.id, title: 'Task 1' })
    await createProjectApproval({
      projectId: project.id,
      taskId: task.id,
      riskLevel: 'low',
      request: { action: 'review' },
    })

    const run = await runPaacReleaseRun(
      {
        projectId: project.id,
        releaseId: 'release-1',
        deploymentProfile: 'team',
      },
      { workspaceRoot: process.cwd() },
    )

    expect(run.projectId).toBe(project.id)
    expect(run.acceptanceRun.passed).toBe(true)
    expect(run.dossierRun.passed).toBe(true)
    expect(run.checks).toHaveLength(2)
    expect(run.passed).toBe(true)
  })
})
