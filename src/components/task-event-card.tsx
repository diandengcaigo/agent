'use client'

import type { TaskEvent } from '@/shared/types'

const TASK_EVENT_LABELS: Record<TaskEvent['type'], string> = {
  task_created: 'Task created',
  task_assigned: 'Assigned',
  task_started: 'Started',
  progress_reported: 'Progress',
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

export function TaskEventCard({ event }: { event: TaskEvent }) {
  const summary = readSummary(event)

  return (
    <div className="rounded-md border bg-card px-3 py-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{TASK_EVENT_LABELS[event.type]}</span>
        <span className="text-[10px] text-muted-foreground">#{event.eventOrdinal}</span>
      </div>
      {summary ? <p className="mt-1 line-clamp-2 text-muted-foreground">{summary}</p> : null}
    </div>
  )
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
    case 'result_submitted':
      return event.payload.summary
    case 'task_blocked':
      return joinSummary(
        event.payload.summary,
        event.payload.blockerType ? `Type: ${event.payload.blockerType}` : null,
      )
    case 'handoff_requested': {
      const target = event.payload.suggestedToAgentMention ?? event.payload.suggestedToAgentId
      return joinSummary(
        event.payload.summary,
        target ? `Target: ${target}` : null,
      )
    }
    case 'handoff_pending_approval':
      return `Pending handoff: ${event.payload.pendingHandoffId}`
    case 'handoff_approved':
      return `Approved for ${event.payload.resolvedToAgentId} by ${event.payload.approvalSource}`
    case 'handoff_rejected':
      return event.payload.reason ?? null
    case 'handoff_dispatched':
      return `Dispatched task: ${event.payload.dispatchedTaskId}`
    case 'verification_started':
      return `${event.payload.requiredCommands} command${event.payload.requiredCommands === 1 ? '' : 's'} to verify`
    case 'task_completed':
      return event.payload.summary
    case 'task_failed':
      return event.payload.reason
  }
}

function joinSummary(...parts: Array<string | null | undefined>): string | null {
  const values = parts.filter((part): part is string => Boolean(part))
  return values.length > 0 ? values.join(' | ') : null
}
