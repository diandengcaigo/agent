import { and, desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type {
  ProjectApprovalRow,
  ProjectCheckpointRow,
  ProjectEventOutboxRow,
  ProjectRecoveryDecisionRow,
  ProjectTaskRow,
} from '@/db/schema'
import { newProjectCheckpointId, newProjectRecoveryDecisionId } from '@/server/ids'
import { deriveRecoveredTaskStatus } from '@/server/task-state-machine'

export interface ProjectRecoverySnapshot {
  generatedAt: number
  taskCounts: Record<ProjectTaskRow['status'], number>
  approvalCounts: Record<ProjectApprovalRow['status'], number>
  outboxCounts: Record<ProjectEventOutboxRow['status'], number>
  expiredLeaseTaskIds: string[]
  failedTaskIds: string[]
  pendingApprovalIds: string[]
  latestEventOrdinal: number | null
}

export interface CreateProjectCheckpointInput {
  projectId: string
  label: string
  summary?: string | null
  createdBy: string
}

export interface RecoveryDecisionInput {
  projectId: string
  actorId: string
  reason?: string | null
}

export class ProjectRecoveryServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'PROJECT_RECOVERY_NOT_FOUND'
      | 'PROJECT_RECOVERY_INVALID_INPUT'
      | 'PROJECT_RECOVERY_VERSION_CONFLICT',
  ) {
    super(message)
    this.name = 'ProjectRecoveryServiceError'
  }
}

export async function getProjectRecoverySnapshot(projectId: string): Promise<ProjectRecoverySnapshot> {
  const [tasks, approvals, outbox, events] = await Promise.all([
    db.query.projectTasks.findMany({ where: eq(schema.projectTasks.projectId, projectId) }),
    db.query.projectApprovals.findMany({ where: eq(schema.projectApprovals.projectId, projectId) }),
    db.query.projectEventOutbox.findMany({ where: eq(schema.projectEventOutbox.projectId, projectId) }),
    db.query.projectEvents.findMany({
      where: eq(schema.projectEvents.projectId, projectId),
      orderBy: [desc(schema.projectEvents.eventOrdinal)],
      limit: 1,
    }),
  ])

  const now = Date.now()
  return {
    generatedAt: now,
    taskCounts: countBy(tasks, ['DRAFT', 'READY', 'WAITING_DEPENDENCY', 'BLOCKED', 'RUNNING', 'REVIEW_REQUIRED', 'COMPLETED', 'FAILED', 'CANCELLED']),
    approvalCounts: countBy(approvals, ['REQUESTED', 'APPROVED', 'REJECTED', 'EXECUTED', 'EXPIRED', 'CANCELLED']),
    outboxCounts: countBy(outbox, ['pending', 'dispatched', 'failed']),
    expiredLeaseTaskIds: tasks
      .filter((task) => task.status === 'RUNNING' && task.leaseExpiresAt !== null && task.leaseExpiresAt < now)
      .map((task) => task.id),
    failedTaskIds: tasks.filter((task) => task.status === 'FAILED').map((task) => task.id),
    pendingApprovalIds: approvals.filter((approval) => approval.status === 'REQUESTED').map((approval) => approval.id),
    latestEventOrdinal: events[0]?.eventOrdinal ?? null,
  }
}

export async function listProjectRecoveryCheckpoints(projectId: string): Promise<ProjectCheckpointRow[]> {
  return db.query.projectCheckpoints.findMany({
    where: eq(schema.projectCheckpoints.projectId, projectId),
    orderBy: [desc(schema.projectCheckpoints.createdAt)],
  })
}

export async function listProjectRecoveryDecisions(projectId: string): Promise<ProjectRecoveryDecisionRow[]> {
  return db.query.projectRecoveryDecisions.findMany({
    where: eq(schema.projectRecoveryDecisions.projectId, projectId),
    orderBy: [desc(schema.projectRecoveryDecisions.createdAt)],
  })
}

export async function createProjectCheckpoint(
  input: CreateProjectCheckpointInput,
): Promise<ProjectCheckpointRow> {
  const projectId = input.projectId.trim()
  const label = input.label.trim()
  const createdBy = input.createdBy.trim()
  if (!projectId || !label || !createdBy) {
    throw new ProjectRecoveryServiceError('projectId, label, and createdBy are required', 'PROJECT_RECOVERY_INVALID_INPUT')
  }

  const project = await db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) })
  if (!project) {
    throw new ProjectRecoveryServiceError(`Project not found: ${projectId}`, 'PROJECT_RECOVERY_NOT_FOUND')
  }

  const snapshot = await getProjectRecoverySnapshot(projectId)
  const now = Date.now()
  const id = newProjectCheckpointId()
  const summary = input.summary?.trim() || null

  return db.transaction((tx) => {
    tx.insert(schema.projectCheckpoints).values({
      id,
      projectId,
      label,
      summary,
      snapshot: {
        ...snapshot,
        projectStatus: project.status,
        projectVersion: project.version,
        projectUpdatedAt: project.updatedAt,
      },
      createdBy,
      createdAt: now,
    }).run()

    insertDecisionTx(tx, {
      projectId,
      checkpointId: id,
      action: 'create_checkpoint',
      status: 'applied',
      actorId: createdBy,
      reason: summary,
      payload: {
        label,
        summary,
        snapshot,
      },
      createdAt: now,
    })

    const checkpoint = tx.select().from(schema.projectCheckpoints).where(eq(schema.projectCheckpoints.id, id)).get()
    if (!checkpoint) {
      throw new ProjectRecoveryServiceError(`Checkpoint not found: ${id}`, 'PROJECT_RECOVERY_NOT_FOUND')
    }
    return checkpoint
  })
}

export async function releaseExpiredProjectTaskLeases(
  input: RecoveryDecisionInput,
): Promise<{ releasedTaskIds: string[]; decision: ProjectRecoveryDecisionRow }> {
  return db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, input.projectId)).get()
    if (!project) {
      throw new ProjectRecoveryServiceError(`Project not found: ${input.projectId}`, 'PROJECT_RECOVERY_NOT_FOUND')
    }

    const now = Date.now()
    const tasks = tx
      .select()
      .from(schema.projectTasks)
      .where(eq(schema.projectTasks.projectId, input.projectId))
      .all()
    const expiredTasks = tasks.filter(
      (task) => task.status === 'RUNNING' && task.leaseExpiresAt !== null && task.leaseExpiresAt < now,
    )

    const releasedTaskIds: string[] = []
    for (const task of expiredTasks) {
      const nextStatus = deriveResetStatus(tx, task.id)
      tx.update(schema.projectTasks)
        .set({
          status: nextStatus,
          leaseOwner: null,
          leaseExpiresAt: null,
          version: task.version + 1,
          updatedAt: now,
        })
        .where(and(eq(schema.projectTasks.id, task.id), eq(schema.projectTasks.version, task.version)))
        .run()
      releasedTaskIds.push(task.id)
    }

    const decision = insertDecisionTx(tx, {
      projectId: input.projectId,
      checkpointId: null,
      action: 'release_expired_leases',
      status: releasedTaskIds.length > 0 ? 'applied' : 'noop',
      actorId: input.actorId,
      reason: input.reason?.trim() || null,
      payload: {
        releasedTaskIds,
        expiredTaskIds: expiredTasks.map((task) => task.id),
      },
      createdAt: now,
    })

    return { releasedTaskIds, decision }
  })
}

export async function requeueFailedProjectTasks(
  input: RecoveryDecisionInput,
): Promise<{ requeuedTaskIds: string[]; decision: ProjectRecoveryDecisionRow }> {
  return db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, input.projectId)).get()
    if (!project) {
      throw new ProjectRecoveryServiceError(`Project not found: ${input.projectId}`, 'PROJECT_RECOVERY_NOT_FOUND')
    }

    const now = Date.now()
    const tasks = tx
      .select()
      .from(schema.projectTasks)
      .where(eq(schema.projectTasks.projectId, input.projectId))
      .all()
    const failedTasks = tasks.filter((task) => task.status === 'FAILED')

    const requeuedTaskIds: string[] = []
    for (const task of failedTasks) {
      const nextStatus = deriveResetStatus(tx, task.id)
      tx.update(schema.projectTasks)
        .set({
          status: nextStatus,
          leaseOwner: null,
          leaseExpiresAt: null,
          version: task.version + 1,
          updatedAt: now,
        })
        .where(and(eq(schema.projectTasks.id, task.id), eq(schema.projectTasks.version, task.version)))
        .run()
      requeuedTaskIds.push(task.id)
    }

    const decision = insertDecisionTx(tx, {
      projectId: input.projectId,
      checkpointId: null,
      action: 'requeue_failed_tasks',
      status: requeuedTaskIds.length > 0 ? 'applied' : 'noop',
      actorId: input.actorId,
      reason: input.reason?.trim() || null,
      payload: {
        requeuedTaskIds,
        failedTaskIds: failedTasks.map((task) => task.id),
      },
      createdAt: now,
    })

    return { requeuedTaskIds, decision }
  })
}

export async function listProjectRecoveryHistory(projectId: string) {
  const [checkpoints, decisions] = await Promise.all([
    listProjectRecoveryCheckpoints(projectId),
    listProjectRecoveryDecisions(projectId),
  ])
  return { checkpoints, decisions }
}

function insertDecisionTx(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  input: {
    projectId: string
    checkpointId: string | null
    action: 'create_checkpoint' | 'release_expired_leases' | 'requeue_failed_tasks' | 'checkpoint_resume'
    status: 'applied' | 'noop' | 'failed'
    actorId: string
    reason: string | null
    payload: Record<string, unknown>
    createdAt: number
  },
): ProjectRecoveryDecisionRow {
  const id = newProjectRecoveryDecisionId()
  tx.insert(schema.projectRecoveryDecisions).values({
    id,
    projectId: input.projectId,
    checkpointId: input.checkpointId,
    action: input.action,
    status: input.status,
    actorId: input.actorId,
    reason: input.reason,
    payload: input.payload,
    createdAt: input.createdAt,
  }).run()
  const decision = tx.select().from(schema.projectRecoveryDecisions).where(eq(schema.projectRecoveryDecisions.id, id)).get()
  if (!decision) {
    throw new ProjectRecoveryServiceError(`Recovery decision not found: ${id}`, 'PROJECT_RECOVERY_NOT_FOUND')
  }
  return decision
}

function deriveResetStatus(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], taskId: string): ProjectTaskRow['status'] {
  const dependencies = tx
    .select()
    .from(schema.projectTaskDependencies)
    .where(eq(schema.projectTaskDependencies.taskId, taskId))
    .all()
  if (dependencies.length === 0) return deriveRecoveredTaskStatus([])

  const dependencyStatuses = dependencies.map((dependency) => {
    const upstream = tx
      .select()
      .from(schema.projectTasks)
      .where(eq(schema.projectTasks.id, dependency.dependsOnTaskId))
      .get()
    return upstream?.status ?? 'FAILED'
  })
  return deriveRecoveredTaskStatus(dependencyStatuses)
}

function countBy<T extends { status: string }, S extends T['status']>(
  rows: T[],
  statuses: readonly S[],
): Record<S, number> {
  const result = Object.fromEntries(statuses.map((status) => [status, 0])) as Record<S, number>
  for (const row of rows) {
    if (Object.prototype.hasOwnProperty.call(result, row.status)) {
      result[row.status as S] += 1
    }
  }
  return result
}
