import { describe, expect, it, vi } from 'vitest'
import { eq } from 'drizzle-orm'
import type Database from 'better-sqlite3'

import * as schema from '@/db/schema'
import { createInMemoryAgentHubDb } from '@/test/native-handoff-test-db'
import { seedNativeHandoffFixture } from '@/test/native-handoff-fixtures'
import type { AgentHandoffRequest, PendingHandoff } from '@/shared/types'

import { buildRequestKey } from './handoff-risk'
import {
  buildPendingHandoffDraft,
  createPendingHandoffService,
  ensurePendingHandoffCanResolve,
  PendingHandoffVersionConflictError,
  SourceDispatchTaskNotFoundError,
} from './pending-handoff-service'

describe('pending-handoff-service', () => {
  it('builds editable draft from original request', () => {
    const draft = buildPendingHandoffDraft({
      suggestedToAgentId: 'ag_reviewer',
      pending: ['Review output'],
      acceptanceCriteria: ['No blockers'],
    })

    expect(draft).toEqual({
      resolvedToAgentId: 'ag_reviewer',
      pending: ['Review output'],
      acceptanceCriteria: ['No blockers'],
      instructions: '',
    })
  })

  it('rejects resolving a non-pending handoff', () => {
    expect(() => ensurePendingHandoffCanResolve({ status: 'dispatched', version: 1 }, 1)).toThrow(
      'Pending handoff is not pending',
    )
  })

  it('rejects stale versions', () => {
    expect(() => ensurePendingHandoffCanResolve({ status: 'pending', version: 2 }, 1)).toThrow(
      'Pending handoff version mismatch',
    )
  })

  it('approves handoff atomically with downstream task and lifecycle events using in-memory sqlite', async () => {
    const fixture = seedPendingHandoffFixture()
    const service = createPendingHandoffService({
      db: fixture.db,
      eventPublisher: fakeEventPublisher(),
      scheduler: fakeSchedulerQueue(),
    })

    const result = await service.approveAndDispatchPendingHandoff(fixture.approvalArgs)

    expect(result.sourceFinalState).toBe('handed_off')
    expect(result.dispatchTaskRowId).toMatch(/^dtask_/)
    expect(countRows(fixture.sqlite, 'dispatch_tasks')).toBe(2)
    expect(countEvents(fixture.sqlite, ['handoff_approved', 'handoff_dispatched', 'task_created'])).toBe(3)
    expect(readPendingHandoff(fixture, fixture.pendingHandoffId)).toMatchObject({
      status: 'dispatched',
      version: 1,
      resolvedToAgentId: fixture.targetAgentId,
      dispatchedTaskId: result.dispatchedTaskId,
    })
  })

  it('rolls back pending update and downstream task when event insert fails', async () => {
    const fixture = seedPendingHandoffFixture({ failOnEventType: 'handoff_dispatched' })
    const service = createPendingHandoffService({
      db: fixture.db,
      eventPublisher: fakeEventPublisher(),
      scheduler: fakeSchedulerQueue(),
    })

    await expect(service.approveAndDispatchPendingHandoff(fixture.approvalArgs)).rejects.toThrow()

    expect(readPendingHandoff(fixture, fixture.pendingHandoffId)).toMatchObject({
      status: 'pending',
      dispatchedTaskId: null,
    })
    expect(countRows(fixture.sqlite, 'dispatch_tasks')).toBe(1)
    expect(countEvents(fixture.sqlite, ['handoff_approved', 'handoff_dispatched'])).toBe(0)
  })

  it('rejects duplicate same-version approval with conflict semantics', async () => {
    const fixture = seedPendingHandoffFixture()
    const service = createPendingHandoffService({
      db: fixture.db,
      eventPublisher: fakeEventPublisher(),
      scheduler: fakeSchedulerQueue(),
    })

    await service.approveAndDispatchPendingHandoff(fixture.approvalArgs)

    await expect(service.approveAndDispatchPendingHandoff(fixture.approvalArgs)).rejects.toBeInstanceOf(
      PendingHandoffVersionConflictError,
    )
    expect(countRows(fixture.sqlite, 'dispatch_tasks')).toBe(2)
  })

  it('publishes committed events and enqueues the downstream dispatch task after approval', async () => {
    const fixture = seedPendingHandoffFixture()
    const eventPublisher = fakeEventPublisher()
    const scheduler = fakeSchedulerQueue()
    const service = createPendingHandoffService({ db: fixture.db, eventPublisher, scheduler })

    const result = await service.approveAndDispatchPendingHandoff(fixture.approvalArgs)

    expect(eventPublisher.publishPersistedHandoffResult).toHaveBeenCalledOnce()
    expect(scheduler.enqueueQueuedDispatchTask).toHaveBeenCalledWith(result.dispatchTaskRowId)
  })

  it('surfaces missing source dispatch tasks as a dedicated error', async () => {
    const fixture = seedPendingHandoffFixture()
    fixture.db.delete(schema.dispatchTasks).where(eq(schema.dispatchTasks.id, fixture.sourceDispatchTaskRowId)).run()
    const service = createPendingHandoffService({
      db: fixture.db,
      eventPublisher: fakeEventPublisher(),
      scheduler: fakeSchedulerQueue(),
    })

    await expect(service.approveAndDispatchPendingHandoff(fixture.approvalArgs)).rejects.toBeInstanceOf(
      SourceDispatchTaskNotFoundError,
    )
  })
})

function seedPendingHandoffFixture(options: { failOnEventType?: string } = {}) {
  const testDb = createInMemoryAgentHubDb(options)
  const fixture = seedNativeHandoffFixture(testDb.sqlite)
  const originalRequest = buildOriginalRequest(fixture)
  const editableDraft = buildPendingHandoffDraft({
    suggestedToAgentId: fixture.targetAgentId,
    pending: originalRequest.pending,
    acceptanceCriteria: originalRequest.acceptanceCriteria,
  })
  const now = 1_700_000_000_100

  testDb.db
    .insert(schema.pendingHandoffs)
    .values({
      id: fixture.pendingHandoffId,
      conversationId: fixture.conversationId,
      parentRunId: fixture.parentRunId,
      sourceTaskId: originalRequest.sourceTaskId,
      fromAgentId: originalRequest.fromAgentId,
      suggestedToAgentId: originalRequest.suggestedToAgentId,
      resolvedToAgentId: null,
      originalRequest,
      editableDraft,
      agentSuggestedRisk: originalRequest.agentSuggestedRisk,
      systemRiskLevel: 'medium',
      systemRiskReasons: [{ code: 'target_not_resolved', message: 'Requires approval' }],
      lineage: originalRequest.lineage,
      handoffDepth: originalRequest.handoffDepth,
      requestKey: originalRequest.requestKey,
      dispatchKey: null,
      requestedEventId: 'tev_handoff_requested',
      pendingApprovalEventId: 'tev_pending_approval',
      status: 'pending',
      version: 0,
      createdAt: now,
    })
    .run()

  return {
    ...testDb,
    ...fixture,
    editableDraft,
    approvalArgs: {
      conversationId: fixture.conversationId,
      pendingHandoffId: fixture.pendingHandoffId,
      expectedVersion: 0,
      resolvedToAgentId: fixture.targetAgentId,
      editedDraft: editableDraft,
      resolvedBy: 'user' as const,
    },
  }
}

function buildOriginalRequest(fixture: ReturnType<typeof seedNativeHandoffFixture>): AgentHandoffRequest {
  const request: AgentHandoffRequest = {
    id: 'hr_pending',
    sourceTaskId: 'task_source',
    parentRunId: fixture.parentRunId,
    fromAgentId: fixture.sourceAgentId,
    lineage: ['task_source'],
    handoffDepth: 1,
    suggestedToAgentId: fixture.targetAgentId,
    objective: 'Review implementation',
    summary: 'Backend task events are ready',
    reason: 'UI review is a separate responsibility',
    completed: ['Implemented task event persistence'],
    pending: ['Review task event cards'],
    acceptanceCriteria: ['Review has no blockers'],
    relevantFiles: ['src/server/task-event-service.ts'],
    changedFiles: ['src/server/task-event-service.ts'],
    artifactIds: [],
    evidence: [{ type: 'file', label: 'Task event service', path: 'src/server/task-event-service.ts' }],
    requiredCapabilities: ['code_review'],
    requestedTools: ['fs_read'],
    requestedPermissions: ['workspace_read'],
    requestedActions: ['review'],
    agentSuggestedRisk: 'medium',
    requestKey: '',
  }
  return { ...request, requestKey: buildRequestKey(request) }
}

function fakeEventPublisher() {
  return {
    publishPersistedHandoffResult: vi.fn(),
  }
}

function fakeSchedulerQueue() {
  return {
    enqueueQueuedDispatchTask: vi.fn(),
  }
}

function countRows(sqlite: Database.Database, table: string): number {
  return sqlite.prepare<[], { count: number }>(`SELECT count(*) AS count FROM ${table}`).get()?.count ?? 0
}

function countEvents(sqlite: Database.Database, types: string[]): number {
  return (
    sqlite
      .prepare<string[], { count: number }>(
        `SELECT count(*) AS count FROM task_events WHERE type IN (${types.map(() => '?').join(',')})`,
      )
      .get(...types)?.count ?? 0
  )
}

function readPendingHandoff(
  fixture: ReturnType<typeof seedPendingHandoffFixture>,
  id: string,
): PendingHandoff | undefined {
  return fixture.db.select().from(schema.pendingHandoffs).where(eqPendingHandoff(id)).get() as PendingHandoff | undefined
}

function eqPendingHandoff(id: string) {
  return eq(schema.pendingHandoffs.id, id)
}
