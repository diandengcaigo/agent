import { describe, expect, it } from 'vitest'

import type { TaskEvent } from '@/shared/types'

import {
  describeTaskEventForAudit,
  groupTaskEventsByAgentForAudit,
  groupTaskEventsForAudit,
} from './task-event-audit'

describe('task event audit formatting', () => {
  it('surfaces causal handoff chain metadata', () => {
    const requested = event('handoff_requested', {
      summary: 'Implementation boundary complete',
      suggestedToAgentId: 'ag_reviewer',
      objective: 'Review implementation',
      reason: 'Needs review',
      completed: ['Implemented UI'],
      pending: ['Review UI'],
      acceptanceCriteria: ['No blockers'],
      relevantFiles: ['src/ui.tsx'],
      changedFiles: ['src/ui.tsx'],
      artifactIds: [],
      evidence: [],
      requiredCapabilities: ['code_review'],
      requestedTools: ['fs_read'],
      requestedPermissions: ['workspace_read'],
      requestedActions: [],
      id: 'hr_1',
      sourceTaskId: 't1',
      parentRunId: 'run_parent',
      fromAgentId: 'ag_builder',
      lineage: ['t1'],
      handoffDepth: 1,
      requestKey: 'handoff:key',
    })
    const approved = event(
      'handoff_approved',
      { resolvedToAgentId: 'ag_reviewer', approvalSource: 'user' },
      { causationId: requested.id },
    )
    const dispatched = event(
      'handoff_dispatched',
      { dispatchedTaskId: 'dtask_2' },
      { causationId: approved.id },
    )

    expect(describeTaskEventForAudit(dispatched)).toMatchObject({
      title: 'Handoff dispatched',
      tone: 'info',
      summary: 'Dispatched downstream task dtask_2',
      metadata: expect.arrayContaining([
        { label: 'Cause', value: approved.id },
        { label: 'Task', value: 't1' },
      ]),
    })
  })

  it('groups events by dispatch task with chronological event order', () => {
    const created = event('task_created', {
      task: { id: 't1', agentId: 'ag_pm', task: 'Plan work' },
    })
    const submitted = event('result_submitted', {
      status: 'complete',
      summary: 'Done',
    }, { eventOrdinal: 4 })
    const started = event('task_started', { childRunId: 'run_child' }, { eventOrdinal: 3 })

    expect(groupTaskEventsForAudit([submitted, created, started])).toEqual([
      {
        dispatchTaskRowId: 'dtask_1',
        taskId: 't1',
        agentId: 'ag_pm',
        events: [created, started, submitted],
      },
    ])
  })

  it('groups events by agent with task count, event count, and latest event', () => {
    const sourceCreated = event('task_created', {
      task: { id: 't1', agentId: 'ag_source', task: 'Read context' },
    }, { agentId: 'ag_source', eventOrdinal: 1 })
    const sourceBlocked = event(
      'task_blocked',
      {
        type: 'blocked',
        summary: 'Need a reviewer',
        blockerType: 'missing_capability',
      },
      { agentId: 'ag_source', eventOrdinal: 2 },
    )
    const reviewerCreated = event('task_created', {
      task: { id: 't2', agentId: 'ag_reviewer', task: 'Review context' },
    }, { agentId: 'ag_reviewer', taskId: 't2', dispatchTaskRowId: 'dtask_2', eventOrdinal: 3 })
    const reviewerCompleted = event(
      'task_completed',
      { summary: 'Reviewed', evidenceCount: 1 },
      { agentId: 'ag_reviewer', taskId: 't2', dispatchTaskRowId: 'dtask_2', eventOrdinal: 4 },
    )

    expect(
      groupTaskEventsByAgentForAudit([
        reviewerCompleted,
        sourceBlocked,
        sourceCreated,
        reviewerCreated,
      ]),
    ).toEqual([
      {
        agentId: 'ag_source',
        taskIds: ['t1'],
        eventCount: 2,
        latestEvent: sourceBlocked,
      },
      {
        agentId: 'ag_reviewer',
        taskIds: ['t2'],
        eventCount: 2,
        latestEvent: reviewerCompleted,
      },
    ])
  })
})

function event<T extends TaskEvent['type']>(
  type: T,
  payload: Extract<TaskEvent, { type: T }>['payload'],
  overrides: Partial<TaskEvent> = {},
): Extract<TaskEvent, { type: T }> {
  const eventOrdinal = overrides.eventOrdinal ?? 1
  return {
    id: overrides.id ?? `tev_${type}_${eventOrdinal}`,
    conversationId: 'conv_1',
    dispatchTaskRowId: overrides.dispatchTaskRowId ?? 'dtask_1',
    runId: 'run_parent',
    taskId: overrides.taskId ?? 't1',
    agentId: overrides.agentId ?? 'ag_pm',
    sequence: eventOrdinal,
    eventOrdinal,
    schemaVersion: 1,
    type,
    actorType: overrides.actorType ?? 'system',
    correlationId: 'corr_1',
    createdAt: 1_700_000_000_000 + eventOrdinal,
    payload,
    ...(overrides.actorId ? { actorId: overrides.actorId } : {}),
    ...(overrides.causationId ? { causationId: overrides.causationId } : {}),
    ...(overrides.idempotencyKey ? { idempotencyKey: overrides.idempotencyKey } : {}),
  } as Extract<TaskEvent, { type: T }>
}
