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

import { createStaffingAssignment } from './staffing-service'
import { createWorkIntakeItem } from './work-intake-service'
import { upsertMemory } from './project-memory-service'
import { createProjectTask } from './paac-task-service'
import { getProjectScorecard } from './project-scorecard-service'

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

describe('project-scorecard-service', () => {
  it('summarizes performance, health, finance, and learning', async () => {
    const project = await createProject({
      name: 'PAAC',
      goal: 'Scorecard',
      budgetTokens: 1000,
      budgetCostMicros: 5_000_000,
    })

    await createProjectTask({ projectId: project.id, title: 'Design' })
    const task = await createProjectTask({ projectId: project.id, title: 'Build' })
    await createWorkIntakeItem(project.id, {
      title: 'New intake',
      sourceType: 'idea',
      priority: 'P1',
      cadence: 'weekly',
    })
    await createStaffingAssignment(project.id, {
      roleName: 'Lead',
      assigneeId: 'ag_lead',
      backupAssigneeId: 'ag_backup',
      handoverSummary: 'Prepared',
      dependencyTeam: 'platform',
      dependencyContract: 'Contract ready',
      status: 'STAFFED',
    })
    await upsertMemory({
      projectId: project.id,
      type: 'lesson',
      content: 'Keep gates independent',
      source: 'retro',
    })
    await upsertMemory({
      projectId: project.id,
      type: 'convention',
      content: 'Always validate after schema changes',
      source: 'retro',
    })
    await createProjectTask({ projectId: project.id, title: 'Complete', dependsOnTaskIds: [task.id] })

    const scorecard = await getProjectScorecard(project.id)

    expect(scorecard.performance.total).toBeGreaterThanOrEqual(3)
    expect(scorecard.finance.budgetTokens).toBe(1000)
    expect(scorecard.learning.lessons).toBe(1)
    expect(scorecard.health.overall).toBe('BLOCKED')
    expect(scorecard.summary.status).toBe('BLOCKED')
    expect(scorecard.performance.statusSummary.COMPLETED).toBeGreaterThanOrEqual(0)
    expect(scorecard.finance.remainingBudgetTokens).toBe(1000)
  })
})
