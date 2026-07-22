import { eq } from 'drizzle-orm'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createProjectApproval, resolveProjectApproval } from '@/server/paac-approval-service'
import { createProjectTask } from '@/server/paac-task-service'
import { createProject } from '@/server/project-service'
import { AutopilotRecoveryExecutionSnapshotSchema } from '@/shared/roadmap-domain-contracts'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import {
  executeAutopilotRecoveryApproval,
  getAutopilotRecoveryExecutionSnapshot,
} from './autopilot-recovery-execution-service'

beforeEach(() => {
  sqliteMem = new Database(':memory:')
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })
  vi.resetAllMocks()
})

afterEach(() => {
  sqliteMem.close()
  ;(globalThis as TestGlobal).__testDb = undefined
})

describe('autopilot-recovery-execution-service', () => {
  it('executes an approved requeue recovery approval and marks it executed', async () => {
    const project = await createProject({ name: 'Recovery execution gate', goal: 'Execute approved recovery only' })
    const task = await createProjectTask({ projectId: project.id, title: 'Failed task', kind: 'implementation' })
    ;(globalThis as TestGlobal).__testDb!.update(schema.projectTasks)
      .set({ status: 'FAILED', version: task.version + 1, updatedAt: Date.now() })
      .where(eq(schema.projectTasks.id, task.id))
      .run()

    const requested = await createProjectApproval({
      projectId: project.id,
      taskId: task.id,
      riskLevel: 'medium',
      request: {
        kind: 'autopilot_recovery_action',
        autopilotCandidateId: `action:project-task:${task.id}:failed:requeue-failed-tasks`,
        issueId: `project-task:${task.id}:failed`,
        action: 'requeue_failed_tasks',
        sideEffect: 'project_recovery_write',
        targetEndpoint: `/api/projects/${project.id}/recovery`,
        reason: 'Approved recovery for failed task.',
        evidence: [{ kind: 'event', id: task.id, label: 'Failed project task' }],
        executionPolicy: 'approval_only_no_execution',
      },
    })
    const approved = await resolveProjectApproval(requested.id, {
      expectedVersion: requested.version,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Safe to requeue.',
    })

    const snapshot = AutopilotRecoveryExecutionSnapshotSchema.parse(await getAutopilotRecoveryExecutionSnapshot())
    expect(snapshot.summary).toMatchObject({ approvals: 1, executable: 1, blocked: 0 })

    const result = await executeAutopilotRecoveryApproval({
      approvalId: approved.id,
      expectedVersion: approved.version,
      executedBy: 'operator',
    })

    expect(result).toMatchObject({
      approval: { id: approved.id, status: 'EXECUTED' },
      decision: { action: 'requeue_failed_tasks', status: 'applied' },
      affectedTaskIds: [task.id],
    })

    const requeuedTask = await (globalThis as TestGlobal).__testDb!.query.projectTasks.findFirst({
      where: eq(schema.projectTasks.id, task.id),
    })
    const executedApproval = await (globalThis as TestGlobal).__testDb!.query.projectApprovals.findFirst({
      where: eq(schema.projectApprovals.id, approved.id),
    })

    expect(requeuedTask?.status).toBe('READY')
    expect(executedApproval).toMatchObject({ status: 'EXECUTED', version: approved.version + 1 })
  })

  it('blocks requested and unsupported recovery approvals', async () => {
    const project = await createProject({ name: 'Blocked recovery execution', goal: 'Keep unsupported actions blocked' })
    const approval = await createProjectApproval({
      projectId: project.id,
      riskLevel: 'medium',
      request: {
        kind: 'autopilot_recovery_action',
        action: 'retry_run',
        sideEffect: 'run_retry',
        reason: 'Retry run is not wired yet.',
        evidence: [],
      },
    })

    const snapshot = AutopilotRecoveryExecutionSnapshotSchema.parse(await getAutopilotRecoveryExecutionSnapshot())
    expect(snapshot.summary).toMatchObject({ approvals: 1, executable: 0, blocked: 1 })

    await expect(
      executeAutopilotRecoveryApproval({
        approvalId: approval.id,
        expectedVersion: approval.version,
        executedBy: 'operator',
      }),
    ).rejects.toThrow('Approval is REQUESTED, not APPROVED.')
  })
})
