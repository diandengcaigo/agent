import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createProjectTask } from '@/server/paac-task-service'
import { createProject } from '@/server/project-service'
import { AutopilotApprovalGateSnapshotSchema } from '@/shared/roadmap-domain-contracts'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

const actionGate = vi.hoisted(() => ({
  getAutopilotActionGateSnapshot: vi.fn(),
}))

vi.mock('./autopilot-action-gate-service', () => actionGate)

import {
  createAutopilotApprovalRequest,
  getAutopilotApprovalGateSnapshot,
} from './autopilot-approval-gate-service'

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

describe('autopilot-approval-gate-service', () => {
  it('creates one pending approval for a human-gated recovery candidate', async () => {
    const project = await createProject({ name: 'Autopilot approval gate', goal: 'Create approval before recovery writes' })
    const task = await createProjectTask({ projectId: project.id, title: 'Failed task', kind: 'implementation' })

    actionGate.getAutopilotActionGateSnapshot.mockResolvedValue({
      generatedAt: 1,
      summary: { candidates: 1, dryRunOnly: 0, requiresApproval: 1, blocked: 0 },
      candidates: [
        {
          id: `action:project-task:${task.id}:failed:requeue-failed-tasks`,
          issueId: `project-task:${task.id}:failed`,
          projectId: project.id,
          action: 'requeue_failed_tasks',
          risk: 'medium',
          gateDecision: 'requires_human_approval',
          reason: 'Requeue changes task state.',
          targetEndpoint: `/api/projects/${project.id}/recovery`,
          sideEffect: 'project_recovery_write',
          evidence: [{ kind: 'event', id: task.id, label: 'Failed project task' }],
          nextStep: 'Open project recovery.',
        },
      ],
    })

    const before = AutopilotApprovalGateSnapshotSchema.parse(await getAutopilotApprovalGateSnapshot())
    expect(before.summary).toMatchObject({ candidates: 1, creatable: 1, alreadyRequested: 0 })

    const first = await createAutopilotApprovalRequest({
      candidateId: before.items[0].candidate.id,
      requestedBy: 'operator',
      reason: 'Prepare recovery approval.',
    })
    const second = await createAutopilotApprovalRequest({
      candidateId: before.items[0].candidate.id,
      requestedBy: 'operator',
    })

    expect(first.created).toBe(true)
    expect(second.created).toBe(false)
    expect(second.approval.id).toBe(first.approval.id)
    expect(first.approval).toMatchObject({
      projectId: project.id,
      taskId: task.id,
      status: 'REQUESTED',
      riskLevel: 'medium',
    })
    expect(first.approval.request).toMatchObject({
      kind: 'autopilot_recovery_action',
      autopilotCandidateId: before.items[0].candidate.id,
      executionPolicy: 'approval_only_no_execution',
    })
  })
})
