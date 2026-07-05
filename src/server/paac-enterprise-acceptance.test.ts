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

import { createProjectApproval } from './paac-approval-service'
import { createProjectTask } from './paac-task-service'
import { runPaacEnterpriseAcceptance } from './paac-enterprise-acceptance'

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

describe('paac-enterprise-acceptance', () => {
  it('passes the team profile when the project core and docs baseline are present', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Enterprise acceptance' })
    const task = await createProjectTask({ projectId: project.id, title: 'Task 1' })
    await createProjectApproval({
      projectId: project.id,
      taskId: task.id,
      riskLevel: 'low',
      request: { action: 'review' },
    })

    const run = await runPaacEnterpriseAcceptance(
      {
        projectId: project.id,
        releaseId: 'release-1',
        deploymentProfile: 'team',
      },
      { workspaceRoot: process.cwd() },
    )

    expect(run.passed).toBe(true)
    expect(run.checks.find((check) => check.id === 'task-loop')?.passed).toBe(true)
    expect(run.checks.find((check) => check.id === 'event-audit')?.passed).toBe(true)
    expect(run.checks.find((check) => check.id === 'approval-loop')?.passed).toBe(true)
    expect(run.checks.find((check) => check.id === 'docs-gap-registry')?.passed).toBe(true)
    expect(run.checks.find((check) => check.id === 'runbooks')?.passed).toBe(true)
    expect(run.summary).toContain('passed')
  })

  it('flags missing provider smoke configuration for enterprise profile', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Enterprise acceptance' })
    await createProjectTask({ projectId: project.id, title: 'Task 1' })

    const run = await runPaacEnterpriseAcceptance(
      {
        projectId: project.id,
        releaseId: 'release-1',
        deploymentProfile: 'enterprise',
      },
      { workspaceRoot: process.cwd(), env: {} },
    )

    expect(run.passed).toBe(false)
    expect(run.checks.find((check) => check.id === 'runtime-catalog')?.passed).toBe(true)
    expect(run.checks.find((check) => check.id === 'backup-restore-baseline')?.passed).toBe(true)
    const provider = run.checks.find((check) => check.id === 'provider-smoke')
    expect(provider?.passed).toBe(false)
    expect(provider?.blockers[0]).toContain('AGENTHUB_REAL_SMOKE_PROVIDER')
  })

  it('requires CODEOWNERS for regulated profile', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Enterprise acceptance' })
    await createProjectTask({ projectId: project.id, title: 'Task 1' })

    const run = await runPaacEnterpriseAcceptance(
      {
        projectId: project.id,
        releaseId: 'release-1',
        deploymentProfile: 'regulated',
      },
      { workspaceRoot: process.cwd(), env: {} },
    )

    expect(run.passed).toBe(false)
    expect(run.checks.find((check) => check.id === 'runtime-catalog')?.passed).toBe(true)
    expect(run.checks.find((check) => check.id === 'backup-restore-baseline')?.passed).toBe(true)
    expect(run.checks.find((check) => check.id === 'ownership-baseline')?.passed).toBe(true)
    expect(run.checks.find((check) => check.id === 'provider-smoke')?.passed).toBe(false)
  })
})
