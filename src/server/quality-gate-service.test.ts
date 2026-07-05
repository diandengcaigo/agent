import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createProject } from '@/server/project-service'
import { createProjectTask } from '@/server/paac-task-service'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { evaluateQualityGates } from './quality-gate-service'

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

describe('quality-gate-service', () => {
  it('returns a QualityGateResult for a valid task', async () => {
    const project = await createProject({ name: 'QG Test', goal: 'Test quality gates' })
    const task = await createProjectTask({
      projectId: project.id,
      title: 'Add user authentication with tests',
      kind: 'implementation',
    })

    const result = await evaluateQualityGates(task.id, project.id)

    expect(result.taskId).toBe(task.id)
    expect(result.projectId).toBe(project.id)
    expect(result.checkedAt).toBeGreaterThan(0)
    expect(result.checks).toHaveLength(6)
    expect(result.allRequiredPassed).toBeDefined()
  })

  it('fails required checks for a task with no test references', async () => {
    const project = await createProject({ name: 'QG Test 2', goal: 'Test gap detection' })
    const task = await createProjectTask({
      projectId: project.id,
      title: 'Simple config change',
      kind: 'implementation',
    })

    const result = await evaluateQualityGates(task.id, project.id)
    // unit_test_pass should be false because title doesn't mention tests
    const unitTestCheck = result.checks.find((c) => c.type === 'unit_test_pass')
    expect(unitTestCheck).toBeDefined()
    expect(unitTestCheck!.passed).toBe(false)
    expect(unitTestCheck!.evidence).toContain('No test files found')
  })

  it('throws for a non-existent task', async () => {
    await expect(evaluateQualityGates('nonexistent', 'prj_test')).rejects.toThrow('Task not found')
  })

  it('throws when task does not belong to the project', async () => {
    const project = await createProject({ name: 'QG Project', goal: 'Ownership check' })
    const task = await createProjectTask({
      projectId: project.id,
      title: 'My task',
      kind: 'implementation',
    })

    await expect(evaluateQualityGates(task.id, 'wrong-project')).rejects.toThrow(
      /does not belong/,
    )
  })

  it('passes all required gates when task mentions tests', async () => {
    const project = await createProject({ name: 'QG Test 3', goal: 'Test pass' })
    const task = await createProjectTask({
      projectId: project.id,
      title: 'Write unit tests for the API endpoint',
      kind: 'implementation',
    })

    const result = await evaluateQualityGates(task.id, project.id)
    const unitTestCheck = result.checks.find((c) => c.type === 'unit_test_pass')
    expect(unitTestCheck!.passed).toBe(true)
  })
})
