import type { AgentRunRow, ArtifactProvenanceRow, ArtifactRow, ProjectEventRow, ProjectTaskRow } from '@/db/schema'
import {
  type ProjectTaskContract,
  type RoadmapTaskStatus,
  type RunProjection,
  type TaskDetail,
  type TaskBoardColumn,
  type TaskBoardItem,
  ProjectTaskContractSchema,
  ProjectTaskEventPayloadSchema,
  TaskDetailSchema,
  TaskBoardItemSchema,
} from '@/shared/roadmap-domain-contracts'

const COLUMN_BY_STATUS: Record<RoadmapTaskStatus, TaskBoardColumn> = {
  DRAFT: 'backlog',
  READY: 'ready',
  WAITING_DEPENDENCY: 'blocked',
  BLOCKED: 'blocked',
  RUNNING: 'running',
  REVIEW_REQUIRED: 'review',
  COMPLETED: 'done',
  FAILED: 'failed',
  CANCELLED: 'failed',
}

const NEXT_ACTION_BY_COLUMN: Record<TaskBoardColumn, string> = {
  backlog: 'Define acceptance criteria and move the task to ready.',
  ready: 'Assign or claim the task for execution.',
  running: 'Watch the run and collect execution evidence.',
  blocked: 'Resolve the blocker or dependency before execution can continue.',
  review: 'Review the produced evidence and approve, reject, or request more evidence.',
  done: 'Archive evidence and update project memory if needed.',
  failed: 'Inspect failure evidence and choose retry, recovery, or cancellation.',
}

export interface TaskDetailProjectionSources {
  events?: ProjectEventRow[]
  artifacts?: ArtifactRow[]
  artifactProvenance?: ArtifactProvenanceRow[]
  run?: AgentRunRow | null
}

function parseStringArray(value: string): string[] {
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

export function toProjectTaskContract(row: ProjectTaskRow): ProjectTaskContract {
  return ProjectTaskContractSchema.parse({
    id: row.id,
    projectId: row.projectId,
    title: row.title,
    description: row.description ?? null,
    status: row.status,
    kind: row.kind,
    assigneeAgentId: row.assigneeAgentId ?? null,
    role: row.role,
    acceptanceCriteria: parseStringArray(row.acceptanceCriteria),
    expectedArtifacts: parseStringArray(row.expectedArtifacts),
    leaseOwner: row.leaseOwner ?? null,
    leaseExpiresAt: row.leaseExpiresAt ?? null,
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    completedAt: row.completedAt ?? null,
  })
}

export function deriveTaskBoardColumn(status: RoadmapTaskStatus): TaskBoardColumn {
  return COLUMN_BY_STATUS[status]
}

export function toTaskBoardItem(row: ProjectTaskRow): TaskBoardItem {
  const task = toProjectTaskContract(row)
  const column = deriveTaskBoardColumn(task.status)
  return TaskBoardItemSchema.parse({
    ...task,
    column,
    priority: 'normal',
    blocker:
      task.status === 'WAITING_DEPENDENCY' || task.status === 'BLOCKED'
        ? { reason: task.status === 'WAITING_DEPENDENCY' ? 'Waiting for dependency completion.' : 'Task is blocked.', evidence: [] }
        : null,
    runProjection: null,
    reviewState: task.status === 'REVIEW_REQUIRED' ? 'requested' : 'none',
    evidence: [],
    nextAction: NEXT_ACTION_BY_COLUMN[column],
  })
}

export function toTaskDetail(row: ProjectTaskRow, sources: TaskDetailProjectionSources = {}): TaskDetail {
  const task = toProjectTaskContract(row)
  const taskEvents = filterTaskEvents(task.id, sources.events ?? [])
  const artifactIds = deriveArtifactIds(task.id, sources.artifacts ?? [], sources.artifactProvenance ?? [])
  const eventEvidence = taskEvents.map((event) => eventRef(event))
  const artifactEvidence = artifactIds.map((id) => ({ kind: 'artifact' as const, id }))
  const runProjection = sources.run ? toRunProjection(sources.run) : null
  const runEvidence = runProjection ? [{ kind: 'run' as const, id: runProjection.runId, label: runProjection.status }] : []

  return reduceTaskDetailProjection({
    task,
    plan: null,
    runProjection,
    review: null,
    evidence: [...eventEvidence, ...artifactEvidence, ...runEvidence],
    events: eventEvidence,
    artifactIds,
  }, taskEvents)
}

export function reduceTaskDetailProjection(initial: TaskDetail, events: ProjectEventRow[]): TaskDetail {
  const seen = new Set<string>()
  let detail = TaskDetailSchema.parse(initial)

  for (const event of [...events].sort((a, b) => a.eventOrdinal - b.eventOrdinal)) {
    if (seen.has(event.id)) continue
    seen.add(event.id)

    const payload = parseProjectTaskEventPayload(event)
    if (!payload || payload.taskId !== detail.task.id) continue

    const eventEvidence = eventRef(event)
    const mergedEvidence = mergeEvidence([...detail.evidence, eventEvidence, ...payload.evidence])
    const mergedEvents = mergeEvidence([...detail.events, eventEvidence])

    if (payload.type === 'task.review_requested') {
      detail = TaskDetailSchema.parse({
        ...detail,
        task: { ...detail.task, status: 'REVIEW_REQUIRED', updatedAt: event.createdAt },
        evidence: mergedEvidence,
        events: mergedEvents,
      })
      continue
    }

    if (payload.type === 'task.review_resolved') {
      const review = parseReview(payload.patch.review)
      const nextStatus = review
        ? review.decision === 'approved'
          ? 'COMPLETED'
          : review.decision === 'rejected'
            ? 'FAILED'
            : 'REVIEW_REQUIRED'
        : detail.task.status
      detail = TaskDetailSchema.parse({
        ...detail,
        task: {
          ...detail.task,
          status: nextStatus,
          updatedAt: event.createdAt,
          completedAt: nextStatus === 'COMPLETED' ? event.createdAt : detail.task.completedAt,
        },
        review,
        evidence: mergeEvidence([
          ...mergedEvidence,
          ...(review?.testResultArtifactIds ?? []).map((id) => ({ kind: 'artifact' as const, id, label: 'Review evidence' })),
        ]),
        events: mergedEvents,
        artifactIds: mergeIds([...detail.artifactIds, ...(review?.testResultArtifactIds ?? [])]),
      })
      continue
    }

    const patchedStatus = typeof payload.patch.status === 'string' ? payload.patch.status : null
    const nextStatus = isRoadmapTaskStatus(patchedStatus) ? patchedStatus : statusForEvent(payload.type)
    if (!nextStatus) {
      detail = TaskDetailSchema.parse({ ...detail, evidence: mergedEvidence, events: mergedEvents })
      continue
    }

    detail = TaskDetailSchema.parse({
      ...detail,
      task: {
        ...detail.task,
        status: nextStatus,
        updatedAt: event.createdAt,
        completedAt: nextStatus === 'COMPLETED' ? event.createdAt : detail.task.completedAt,
      },
      evidence: mergedEvidence,
      events: mergedEvents,
    })
  }

  return TaskDetailSchema.parse(detail)
}

function filterTaskEvents(taskId: string, events: ProjectEventRow[]): ProjectEventRow[] {
  return events.filter((event) => event.taskId === taskId || event.payload.taskId === taskId)
}

function parseProjectTaskEventPayload(event: ProjectEventRow) {
  const candidate = {
    ...event.payload,
    type: event.payload.type ?? event.type,
    taskId: event.payload.taskId ?? event.taskId,
  }
  const parsed = ProjectTaskEventPayloadSchema.safeParse(candidate)
  return parsed.success ? parsed.data : null
}

function statusForEvent(type: string): RoadmapTaskStatus | null {
  switch (type) {
    case 'task.created':
      return 'READY'
    case 'task.claimed':
    case 'task.assigned':
      return 'RUNNING'
    case 'task.blocked':
      return 'BLOCKED'
    case 'task.completed':
      return 'COMPLETED'
    case 'task.cancelled':
      return 'CANCELLED'
    default:
      return null
  }
}

function isRoadmapTaskStatus(value: unknown): value is RoadmapTaskStatus {
  return typeof value === 'string' && value in COLUMN_BY_STATUS
}

function parseReview(value: unknown): TaskDetail['review'] {
  const parsed = TaskDetailSchema.shape.review.unwrap().safeParse(value)
  return parsed.success ? parsed.data : null
}

function deriveArtifactIds(
  taskId: string,
  artifacts: ArtifactRow[],
  provenance: ArtifactProvenanceRow[],
): string[] {
  const artifactIdsFromProvenance = provenance
    .filter((row) => row.taskId === taskId)
    .map((row) => row.artifactId)
  const artifactIds = new Set(artifactIdsFromProvenance)
  for (const artifact of artifacts) {
    if (artifactIdsFromProvenance.includes(artifact.id)) artifactIds.add(artifact.id)
  }
  return [...artifactIds]
}

function toRunProjection(row: AgentRunRow): RunProjection {
  return {
    runId: row.id,
    status: row.status,
    agentId: row.agentId,
    startedAt: row.startedAt,
    endedAt: row.finishedAt ?? null,
    error: row.error ?? null,
  }
}

function eventRef(event: ProjectEventRow) {
  return { kind: 'event' as const, id: event.id, label: event.type }
}

function mergeEvidence(items: TaskDetail['evidence']): TaskDetail['evidence'] {
  const seen = new Set<string>()
  const merged: TaskDetail['evidence'] = []
  for (const item of items) {
    const key = `${item.kind}:${item.id}`
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(item)
  }
  return merged
}

function mergeIds(ids: string[]): string[] {
  return [...new Set(ids)]
}
