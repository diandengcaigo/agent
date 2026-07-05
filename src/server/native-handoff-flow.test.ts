import { eq } from 'drizzle-orm'
import { describe, expect, it, vi } from 'vitest'

import { schema } from '@/db/client'
import { createInMemoryAgentHubDb } from '@/test/native-handoff-test-db'
import { seedNativeHandoffFixture } from '@/test/native-handoff-fixtures'
import type { AgentHandoffRequest, HandoffDecision, PendingHandoff, TaskEvent } from '@/shared/types'

import { buildDispatchKey, buildRequestKey, classifyHandoffRisk } from './handoff-risk'
import {
  buildPendingHandoffDraft,
  createPendingHandoffInTransaction,
  createPendingHandoffService,
  dispatchHandoffInTransaction,
} from './pending-handoff-service'
import { appendTaskEventInTransaction, canTransitionDispatchTaskState } from './task-event-service'

describe('native multi-agent handoff flow', () => {
  it('keeps result submission separate from completion', () => {
    expect(canTransitionDispatchTaskState('running', 'verifying')).toBe(true)
    expect(canTransitionDispatchTaskState('running', 'completed')).toBe(false)
    expect(canTransitionDispatchTaskState('verifying', 'completed')).toBe(true)
  })

  it('uses separate request and dispatch keys after user edits', () => {
    const request = handoffRequest()

    expect(buildRequestKey(request)).not.toBe(
      buildDispatchKey(request, {
        resolvedToAgentId: 'ag_target',
        pending: ['Review button and mobile state'],
        acceptanceCriteria: ['No blocker'],
      }),
    )
  })

  it('does not auto-dispatch low risk when flag is off', () => {
    const decision = classifyHandoffRisk(handoffRequest(), {
      autoDispatchEnabled: false,
      allowedAutoDispatchKinds: ['read_only'],
    })

    expect(decision.systemRiskLevel).toBe('low')
    expect(decision.decision).toBe('pending_approval')
  })

  it('creates pending approval for low risk when auto dispatch is disabled', () => {
    const { db, sqlite } = createInMemoryAgentHubDb()
    const fixture = seedNativeHandoffFixture(sqlite)
    markSourceRunning(db, fixture.sourceDispatchTaskRowId)
    const request = handoffRequest({
      parentRunId: fixture.parentRunId,
      sourceTaskId: 'task_source',
      fromAgentId: fixture.sourceAgentId,
      suggestedToAgentId: fixture.targetAgentId,
    })
    const decision: HandoffDecision = {
      requestId: request.id,
      resolvedToAgentId: null,
      decision: 'pending_approval',
      systemRiskLevel: 'low',
      systemRiskReasons: [],
    }

    const result = db.transaction((tx) => {
      const requestedEvent = appendTaskEventInTransaction(tx, {
        dispatchTaskRowId: fixture.sourceDispatchTaskRowId,
        type: 'handoff_requested',
        payload: request,
        actorType: 'agent',
        actorId: fixture.sourceAgentId,
        idempotencyKey: `${request.requestKey}:requested`,
      })
      return createPendingHandoffInTransaction({
        tx,
        sourceDispatchTaskRowId: fixture.sourceDispatchTaskRowId,
        requestedEventId: requestedEvent.id,
        conversationId: fixture.conversationId,
        parentRunId: fixture.parentRunId,
        request,
        decision,
      })
    })

    expect(result.sourceFinalState).toBe('waiting_approval')
    expect(countRows(sqlite, 'pending_handoffs')).toBe(1)
    expect(sourceTaskState(db, fixture.sourceDispatchTaskRowId)).toBe('waiting_approval')
    expect(sourceEventTypes(db, fixture.sourceDispatchTaskRowId)).toEqual([
      'handoff_requested',
      'handoff_pending_approval',
    ])
  })

  it('auto dispatches low risk when policy allows it', () => {
    const { db, sqlite } = createInMemoryAgentHubDb()
    const fixture = seedNativeHandoffFixture(sqlite)
    markSourceRunning(db, fixture.sourceDispatchTaskRowId)
    const request = handoffRequest({
      parentRunId: fixture.parentRunId,
      sourceTaskId: 'task_source',
      fromAgentId: fixture.sourceAgentId,
      suggestedToAgentId: fixture.targetAgentId,
    })
    const draft = buildPendingHandoffDraft({
      suggestedToAgentId: fixture.targetAgentId,
      pending: request.pending,
      acceptanceCriteria: request.acceptanceCriteria,
    })

    const result = db.transaction((tx) => {
      const requestedEvent = appendTaskEventInTransaction(tx, {
        dispatchTaskRowId: fixture.sourceDispatchTaskRowId,
        type: 'handoff_requested',
        payload: request,
        actorType: 'agent',
        actorId: fixture.sourceAgentId,
        idempotencyKey: `${request.requestKey}:requested`,
      })
      return dispatchHandoffInTransaction({
        tx,
        conversationId: fixture.conversationId,
        parentRunId: fixture.parentRunId,
        sourceDispatchTaskRowId: fixture.sourceDispatchTaskRowId,
        originalRequest: request,
        resolvedToAgentId: fixture.targetAgentId,
        editedDraft: draft,
        approvalCauseEventId: requestedEvent.id,
        decisionSource: 'policy',
      })
    })

    expect(countRows(sqlite, 'pending_handoffs')).toBe(0)
    expect(countRows(sqlite, 'dispatch_tasks')).toBe(2)
    expect(result.sourceFinalState).toBe('handed_off')
    expect(sourceTaskState(db, fixture.sourceDispatchTaskRowId)).toBe('handed_off')
    expect(sourceEventTypes(db, fixture.sourceDispatchTaskRowId)).toEqual([
      'handoff_requested',
      'handoff_approved',
      'handoff_dispatched',
    ])
  })

  it('approved pending handoff moves source task to handed_off and enqueues child task', async () => {
    const { db, sqlite } = createInMemoryAgentHubDb()
    const fixture = seedNativeHandoffFixture(sqlite)
    markSourceRunning(db, fixture.sourceDispatchTaskRowId)
    const pending = seedPendingApproval(db, fixture)
    const scheduler = fakeSchedulerQueue()
    const service = createPendingHandoffService({
      db,
      eventPublisher: fakeEventPublisher(),
      scheduler,
    })

    const result = await service.approveAndDispatchPendingHandoff({
      conversationId: fixture.conversationId,
      pendingHandoffId: pending.id,
      expectedVersion: 0,
      resolvedToAgentId: fixture.targetAgentId,
      editedDraft: pending.editableDraft,
      resolvedBy: 'user',
    })

    expect(sourceTaskState(db, fixture.sourceDispatchTaskRowId)).toBe('handed_off')
    expect(scheduler.enqueueQueuedDispatchTask).toHaveBeenCalledWith(result.dispatchTaskRowId)
  })

  it('approved pending handoff still resolves when the source task has already failed', async () => {
    const { db, sqlite } = createInMemoryAgentHubDb()
    const fixture = seedNativeHandoffFixture(sqlite)
    markSourceRunning(db, fixture.sourceDispatchTaskRowId)
    const pending = seedPendingApproval(db, fixture)
    markSourceFailed(db, fixture.sourceDispatchTaskRowId)
    const scheduler = fakeSchedulerQueue()
    const service = createPendingHandoffService({
      db,
      eventPublisher: fakeEventPublisher(),
      scheduler,
    })

    const result = await service.approveAndDispatchPendingHandoff({
      conversationId: fixture.conversationId,
      pendingHandoffId: pending.id,
      expectedVersion: 0,
      resolvedToAgentId: fixture.targetAgentId,
      editedDraft: pending.editableDraft,
      resolvedBy: 'user',
    })

    expect(sourceTaskState(db, fixture.sourceDispatchTaskRowId)).toBe('handed_off')
    expect(result.sourceFinalState).toBe('handed_off')
    expect(scheduler.enqueueQueuedDispatchTask).toHaveBeenCalledWith(result.dispatchTaskRowId)
  })

  it('rejected pending handoff leaves waiting_approval for continuation or user input', async () => {
    const { db, sqlite } = createInMemoryAgentHubDb()
    const fixture = seedNativeHandoffFixture(sqlite)
    markSourceRunning(db, fixture.sourceDispatchTaskRowId)
    const pending = seedPendingApproval(db, fixture)
    const service = createPendingHandoffService({
      db,
      eventPublisher: fakeEventPublisher(),
      scheduler: fakeSchedulerQueue(),
    })

    await service.rejectPendingHandoff({
      conversationId: fixture.conversationId,
      pendingHandoffId: pending.id,
      expectedVersion: 0,
      resolvedBy: 'user',
      rejectionResolution: 'resume_source',
    })

    expect(sourceTaskState(db, fixture.sourceDispatchTaskRowId)).toBe('assigned')
  })

  it('uses event-level idempotency keys and real causation event ids', () => {
    const { db, sqlite } = createInMemoryAgentHubDb()
    const fixture = seedNativeHandoffFixture(sqlite)
    markSourceRunning(db, fixture.sourceDispatchTaskRowId)
    const request = handoffRequest({
      parentRunId: fixture.parentRunId,
      sourceTaskId: 'task_source',
      fromAgentId: fixture.sourceAgentId,
      suggestedToAgentId: fixture.targetAgentId,
    })
    const draft = buildPendingHandoffDraft({
      suggestedToAgentId: fixture.targetAgentId,
      pending: request.pending,
      acceptanceCriteria: request.acceptanceCriteria,
    })
    const dispatchKey = buildDispatchKey(request, {
      resolvedToAgentId: fixture.targetAgentId,
      pending: draft.pending,
      acceptanceCriteria: draft.acceptanceCriteria,
    })

    db.transaction((tx) => {
      const requestedEvent = appendTaskEventInTransaction(tx, {
        dispatchTaskRowId: fixture.sourceDispatchTaskRowId,
        type: 'handoff_requested',
        payload: request,
        actorType: 'agent',
        actorId: fixture.sourceAgentId,
        idempotencyKey: `${request.requestKey}:requested`,
      })
      dispatchHandoffInTransaction({
        tx,
        conversationId: fixture.conversationId,
        parentRunId: fixture.parentRunId,
        sourceDispatchTaskRowId: fixture.sourceDispatchTaskRowId,
        originalRequest: request,
        resolvedToAgentId: fixture.targetAgentId,
        editedDraft: draft,
        approvalCauseEventId: requestedEvent.id,
        decisionSource: 'policy',
      })
    })

    const events = sourceEvents(db, fixture.sourceDispatchTaskRowId)
    expect(events.map((event) => event.idempotencyKey)).toEqual([
      `${request.requestKey}:requested`,
      `${dispatchKey}:approved`,
      `${dispatchKey}:dispatched`,
    ])
    expect(events[1].causationId).toBe(events[0].id)
    expect(events[2].causationId).toBe(events[1].id)
  })

  it('allocates globally unique event ordinals across conversations', () => {
    const { db, sqlite } = createInMemoryAgentHubDb()
    const first = seedNativeHandoffFixture(sqlite)
    const second = seedNativeHandoffFixtureWithIds(sqlite, {
      conversationId: 'conv_native_handoff_2',
      sourceAgentId: 'ag_source_2',
      targetAgentId: 'ag_target_2',
      parentRunId: 'run_parent_2',
      sourceDispatchTaskRowId: 'dtask_source_2',
    })
    markSourceRunning(db, first.sourceDispatchTaskRowId)
    markSourceRunning(db, second.sourceDispatchTaskRowId)

    const a = db.transaction((tx) =>
      appendTaskEventInTransaction(tx, {
        dispatchTaskRowId: first.sourceDispatchTaskRowId,
        type: 'progress_reported',
        payload: { type: 'progress', summary: 'A' },
        actorType: 'agent',
      }),
    )
    const b = db.transaction((tx) =>
      appendTaskEventInTransaction(tx, {
        dispatchTaskRowId: second.sourceDispatchTaskRowId,
        type: 'progress_reported',
        payload: { type: 'progress', summary: 'B' },
        actorType: 'agent',
      }),
    )

    expect(a.eventOrdinal).not.toBe(b.eventOrdinal)
  })
})

function handoffRequest(overrides: Partial<AgentHandoffRequest> = {}): AgentHandoffRequest {
  const request: AgentHandoffRequest = {
    id: 'hr_1',
    sourceTaskId: 'task_source',
    parentRunId: 'run_parent',
    fromAgentId: 'ag_source',
    suggestedToAgentId: 'ag_target',
    suggestedToAgentMention: '@Target',
    objective: 'Review implementation',
    summary: 'Ready for review',
    reason: 'Implementation complete',
    completed: ['Implemented button'],
    pending: ['Review button'],
    acceptanceCriteria: ['No blocker'],
    relevantFiles: ['src/button.tsx'],
    changedFiles: ['src/button.tsx'],
    artifactIds: [],
    evidence: [],
    requiredCapabilities: ['code_review'],
    requestedTools: ['fs_read'],
    requestedPermissions: ['workspace_read'],
    requestedActions: [],
    lineage: ['task_source'],
    handoffDepth: 1,
    requestKey: '',
    ...overrides,
  }
  return { ...request, requestKey: buildRequestKey(request) }
}

function markSourceRunning(db: ReturnType<typeof createInMemoryAgentHubDb>['db'], dispatchTaskRowId: string): void {
  db
    .update(schema.dispatchTasks)
    .set({ currentState: 'running' })
    .where(eq(schema.dispatchTasks.id, dispatchTaskRowId))
    .run()
}

function markSourceFailed(db: ReturnType<typeof createInMemoryAgentHubDb>['db'], dispatchTaskRowId: string): void {
  db
    .update(schema.dispatchTasks)
    .set({ currentState: 'failed' })
    .where(eq(schema.dispatchTasks.id, dispatchTaskRowId))
    .run()
}

function seedPendingApproval(
  db: ReturnType<typeof createInMemoryAgentHubDb>['db'],
  fixture: ReturnType<typeof seedNativeHandoffFixture>,
): PendingHandoff {
  const request = handoffRequest({
    parentRunId: fixture.parentRunId,
    sourceTaskId: 'task_source',
    fromAgentId: fixture.sourceAgentId,
    suggestedToAgentId: fixture.targetAgentId,
  })
  const decision: HandoffDecision = {
    requestId: request.id,
    resolvedToAgentId: null,
    decision: 'pending_approval',
    systemRiskLevel: 'low',
    systemRiskReasons: [],
  }
  return db.transaction((tx) => {
    const requestedEvent = appendTaskEventInTransaction(tx, {
      dispatchTaskRowId: fixture.sourceDispatchTaskRowId,
      type: 'handoff_requested',
      payload: request,
      actorType: 'agent',
      actorId: fixture.sourceAgentId,
      idempotencyKey: `${request.requestKey}:requested`,
    })
    return createPendingHandoffInTransaction({
      tx,
      sourceDispatchTaskRowId: fixture.sourceDispatchTaskRowId,
      requestedEventId: requestedEvent.id,
      conversationId: fixture.conversationId,
      parentRunId: fixture.parentRunId,
      request,
      decision,
    }).pendingHandoff!
  })
}

function sourceTaskState(
  db: ReturnType<typeof createInMemoryAgentHubDb>['db'],
  dispatchTaskRowId: string,
) {
  return db.select().from(schema.dispatchTasks).where(eq(schema.dispatchTasks.id, dispatchTaskRowId)).get()
    ?.currentState
}

function sourceEvents(
  db: ReturnType<typeof createInMemoryAgentHubDb>['db'],
  dispatchTaskRowId: string,
): Array<TaskEvent & { idempotencyKey?: string | null; causationId?: string | null }> {
  return db
    .select()
    .from(schema.taskEvents)
    .where(eq(schema.taskEvents.dispatchTaskRowId, dispatchTaskRowId))
    .all()
    .map((row) => ({
      id: row.id,
      conversationId: row.conversationId,
      dispatchTaskRowId: row.dispatchTaskRowId,
      runId: row.runId,
      taskId: row.taskId,
      ...(row.agentId ? { agentId: row.agentId } : {}),
      sequence: row.sequence,
      eventOrdinal: row.eventOrdinal,
      schemaVersion: 1,
      type: row.type,
      actorType: row.actorType,
      ...(row.actorId ? { actorId: row.actorId } : {}),
      correlationId: row.correlationId,
      ...(row.causationId ? { causationId: row.causationId } : {}),
      ...(row.idempotencyKey ? { idempotencyKey: row.idempotencyKey } : {}),
      payload: row.payload,
      createdAt: row.createdAt,
    })) as Array<TaskEvent & { idempotencyKey?: string | null; causationId?: string | null }>
}

function sourceEventTypes(
  db: ReturnType<typeof createInMemoryAgentHubDb>['db'],
  dispatchTaskRowId: string,
): string[] {
  return sourceEvents(db, dispatchTaskRowId).map((event) => event.type)
}

function countRows(sqlite: ReturnType<typeof createInMemoryAgentHubDb>['sqlite'], table: string): number {
  return sqlite.prepare<[], { count: number }>(`SELECT count(*) AS count FROM ${table}`).get()?.count ?? 0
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

function seedNativeHandoffFixtureWithIds(
  sqlite: ReturnType<typeof createInMemoryAgentHubDb>['sqlite'],
  ids: {
    conversationId: string
    sourceAgentId: string
    targetAgentId: string
    parentRunId: string
    sourceDispatchTaskRowId: string
  },
) {
  const now = 1_700_000_000_000
  sqlite.prepare(`
    INSERT INTO agents (
      id, name, avatar, description, capabilities, system_prompt, adapter_name,
      tool_names, is_builtin, is_orchestrator, supports_vision, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?)
  `).run(ids.sourceAgentId, 'Source 2', 'S', 'Source test agent', '[]', 'source', 'mock', '[]', now)
  sqlite.prepare(`
    INSERT INTO agents (
      id, name, avatar, description, capabilities, system_prompt, adapter_name,
      tool_names, is_builtin, is_orchestrator, supports_vision, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?)
  `).run(ids.targetAgentId, 'Target 2', 'T', 'Target test agent', '[]', 'target', 'mock', '[]', now)
  sqlite.prepare(`
    INSERT INTO conversations (
      id, title, mode, agent_ids, created_at, updated_at
    ) VALUES (?, ?, 'group', ?, ?, ?)
  `).run(ids.conversationId, 'Native handoff fixture 2', JSON.stringify([ids.sourceAgentId, ids.targetAgentId]), now, now)
  sqlite.prepare(`
    INSERT INTO agent_runs (
      id, conversation_id, agent_id, trigger_message_id, status, parent_run_id, started_at
    ) VALUES (?, ?, ?, NULL, 'running', NULL, ?)
  `).run(ids.parentRunId, ids.conversationId, ids.sourceAgentId, now)
  sqlite.prepare(`
    INSERT INTO dispatch_tasks (
      id, conversation_id, parent_run_id, task_id, agent_id, plan_item,
      current_state, state_version, last_event_sequence, created_at, updated_at
    ) VALUES (?, ?, ?, 'task_source_2', ?, ?, 'waiting_approval', 0, 0, ?, ?)
  `).run(
    ids.sourceDispatchTaskRowId,
    ids.conversationId,
    ids.parentRunId,
    ids.sourceAgentId,
    JSON.stringify({ id: 'task_source_2', agentId: ids.sourceAgentId, task: 'Source task 2' }),
    now,
    now,
  )
  return ids
}
