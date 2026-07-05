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

import { createProject } from '@/server/project-service'
import { createProjectTask } from '@/server/paac-task-service'
import { createProjectApproval } from '@/server/paac-approval-service'
import { runPaacEnterpriseAcceptance } from '@/server/paac-enterprise-acceptance'
import { runPaacDeliveryDossier } from '@/server/paac-delivery-dossier'

import { getObservabilityGateSummary } from './observability-gate'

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

describe('observability-gate', () => {
  it('summarizes the observability gate for the local control surface', async () => {
    const project = await createProject({ name: 'Observability Gate', goal: 'Track health and freshness' })
    const task = await createProjectTask({ projectId: project.id, title: 'Task 1' })
    await createProjectApproval({
      projectId: project.id,
      taskId: task.id,
      riskLevel: 'low',
      request: { action: 'review' },
    })
    await runPaacEnterpriseAcceptance(
      {
        projectId: project.id,
        releaseId: 'release-1',
        deploymentProfile: 'team',
      },
      { workspaceRoot: process.cwd() },
    )
    await runPaacDeliveryDossier(
      {
        projectId: project.id,
        releaseId: 'release-1',
        deploymentProfile: 'team',
      },
      { workspaceRoot: process.cwd() },
    )

    const gate = await getObservabilityGateSummary()

    expect(gate.totalSignals).toBe(6)
    expect(gate.checks.some((check) => check.id === 'usage-coverage')).toBe(true)
    expect(gate.checks.some((check) => check.id === 'project-freshness')).toBe(true)
    expect(gate.checks.some((check) => check.id === 'otel-config')).toBe(true)
    expect(gate.platform).toBeDefined()
  })
})
