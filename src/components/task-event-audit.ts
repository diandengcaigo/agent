import type { TaskEvent } from '@/shared/types'

export type TaskEventAuditTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger'

export interface TaskEventAuditDescription {
  title: string
  summary: string | null
  tone: TaskEventAuditTone
  metadata: Array<{ label: string; value: string }>
}

export interface TaskEventAuditGroup {
  dispatchTaskRowId: string
  taskId: string
  agentId?: string
  events: TaskEvent[]
}

export interface AgentTaskEventAuditGroup {
  agentId: string
  taskIds: string[]
  eventCount: number
  latestEvent: TaskEvent
}

const TASK_EVENT_TITLES: Record<TaskEvent['type'], string> = {
  task_created: 'Task created',
  task_assigned: 'Assigned',
  task_started: 'Started',
  progress_reported: 'Progress reported',
  task_blocked: 'Blocked',
  handoff_requested: 'Handoff requested',
  handoff_pending_approval: 'Handoff approval needed',
  handoff_approved: 'Handoff approved',
  handoff_rejected: 'Handoff rejected',
  handoff_dispatched: 'Handoff dispatched',
  result_submitted: 'Result submitted',
  verification_started: 'Verification started',
  task_completed: 'Completed',
  task_failed: 'Failed',
}

export function groupTaskEventsForAudit(events: readonly TaskEvent[]): TaskEventAuditGroup[] {
  const byTask = new Map<string, TaskEventAuditGroup>()
  for (const event of [...events].sort((a, b) => a.eventOrdinal - b.eventOrdinal)) {
    const existing = byTask.get(event.dispatchTaskRowId)
    if (existing) {
      existing.events.push(event)
      if (!existing.agentId && event.agentId) existing.agentId = event.agentId
      continue
    }
    byTask.set(event.dispatchTaskRowId, {
      dispatchTaskRowId: event.dispatchTaskRowId,
      taskId: event.taskId,
      ...(event.agentId ? { agentId: event.agentId } : {}),
      events: [event],
    })
  }
  return [...byTask.values()]
}

export function groupTaskEventsByAgentForAudit(
  events: readonly TaskEvent[],
): AgentTaskEventAuditGroup[] {
  const byAgent = new Map<string, AgentTaskEventAuditGroup>()
  for (const event of [...events].sort((a, b) => a.eventOrdinal - b.eventOrdinal)) {
    if (!event.agentId) continue
    const existing = byAgent.get(event.agentId)
    if (existing) {
      if (!existing.taskIds.includes(event.taskId)) existing.taskIds.push(event.taskId)
      existing.eventCount += 1
      existing.latestEvent = event
      continue
    }
    byAgent.set(event.agentId, {
      agentId: event.agentId,
      taskIds: [event.taskId],
      eventCount: 1,
      latestEvent: event,
    })
  }
  return [...byAgent.values()]
}

export function describeTaskEventForAudit(event: TaskEvent): TaskEventAuditDescription {
  return {
    title: TASK_EVENT_TITLES[event.type],
    summary: readSummary(event),
    tone: readTone(event),
    metadata: readMetadata(event),
  }
}

function readTone(event: TaskEvent): TaskEventAuditTone {
  switch (event.type) {
    case 'task_completed':
      return 'success'
    case 'task_failed':
    case 'handoff_rejected':
      return 'danger'
    case 'task_blocked':
    case 'handoff_pending_approval':
      return 'warning'
    case 'handoff_requested':
    case 'handoff_approved':
    case 'handoff_dispatched':
    case 'result_submitted':
    case 'verification_started':
      return 'info'
    default:
      return 'neutral'
  }
}

function readSummary(event: TaskEvent): string | null {
  switch (event.type) {
    case 'task_created':
      return event.payload.task.task
    case 'task_assigned':
      return `Assigned to ${event.payload.assignedAgentId}`
    case 'task_started':
      return `Run ${event.payload.childRunId} started`
    case 'progress_reported':
      return event.payload.summary
    case 'task_blocked':
      return joinSummary(
        event.payload.summary,
        event.payload.blockerType ? `Blocker: ${event.payload.blockerType}` : null,
        event.payload.blockers?.length ? `Details: ${event.payload.blockers.join(', ')}` : null,
      )
    case 'handoff_requested': {
      const target = event.payload.suggestedToAgentMention ?? event.payload.suggestedToAgentId
      return joinSummary(event.payload.summary, target ? `Target: ${target}` : null)
    }
    case 'handoff_pending_approval':
      return `Waiting for approval on ${event.payload.pendingHandoffId}`
    case 'handoff_approved':
      return `Approved for ${event.payload.resolvedToAgentId} by ${event.payload.approvalSource}`
    case 'handoff_rejected':
      return event.payload.reason ?? 'Handoff was rejected'
    case 'handoff_dispatched':
      return `Dispatched downstream task ${event.payload.dispatchedTaskId}`
    case 'result_submitted':
      return event.payload.summary
    case 'verification_started':
      return `${event.payload.requiredCommands} command${event.payload.requiredCommands === 1 ? '' : 's'} to verify`
    case 'task_completed':
      return joinSummary(event.payload.summary, `${event.payload.evidenceCount} evidence item${event.payload.evidenceCount === 1 ? '' : 's'}`)
    case 'task_failed':
      return event.payload.reason
  }
}

function readMetadata(event: TaskEvent): Array<{ label: string; value: string }> {
  const metadata: Array<{ label: string; value: string }> = [
    { label: 'Task', value: event.taskId },
    { label: 'Event', value: `#${event.eventOrdinal}` },
    { label: 'Actor', value: event.actorId ? `${event.actorType}:${event.actorId}` : event.actorType },
  ]
  if (event.agentId) metadata.push({ label: 'Agent', value: event.agentId })
  if (event.runId) metadata.push({ label: 'Run', value: event.runId })
  if (event.causationId) metadata.push({ label: 'Cause', value: event.causationId })
  if (event.correlationId) metadata.push({ label: 'Correlation', value: event.correlationId })
  if (event.idempotencyKey) metadata.push({ label: 'Idempotency', value: event.idempotencyKey })
  return metadata
}

function joinSummary(...parts: Array<string | null | undefined>): string | null {
  const values = parts.filter((part): part is string => Boolean(part))
  return values.length > 0 ? values.join(' | ') : null
}
