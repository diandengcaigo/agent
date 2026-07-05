import { and, asc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectTaskRow } from '@/db/schema'
import { newProjectTaskId } from '@/server/ids'
import { appendProjectEventInTransaction } from './paac-event-service'

export type ProjectTaskStatus = ProjectTaskRow['status']

export class PaacTaskServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'PAAC_TASK_NOT_FOUND'
      | 'PAAC_TASK_PROJECT_NOT_FOUND'
      | 'PAAC_TASK_VERSION_CONFLICT'
      | 'PAAC_TASK_INVALID_INPUT',
  ) {
    super(message)
    this.name = 'PaacTaskServiceError'
  }
}

export interface CreateProjectTaskInput {
  projectId: string
  title: string
  description?: string | null
  kind?: string
  assigneeAgentId?: string | null
  dependsOnTaskIds?: string[]
}

export interface ClaimReadyProjectTaskInput {
  projectId: string
  leaseOwner: string
  leaseMs?: number
  capabilityTags?: string[]
}

export interface CompleteProjectTaskInput {
  expectedVersion: number
}

export async function listProjectTasks(projectId: string): Promise<ProjectTaskRow[]> {
  return db.query.projectTasks.findMany({
    where: eq(schema.projectTasks.projectId, projectId),
    orderBy: [asc(schema.projectTasks.createdAt)],
  })
}

export async function createProjectTask(input: CreateProjectTaskInput): Promise<ProjectTaskRow> {
  const title = normalizeRequired(input.title, 'title')
  const kind = normalizeRequired(input.kind ?? 'implementation', 'kind')
  const dependencyIds = [...new Set(input.dependsOnTaskIds ?? [])]
  const now = Date.now()
  const id = newProjectTaskId()

  db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, input.projectId)).get()
    if (!project) {
      throw new PaacTaskServiceError(`Project not found: ${input.projectId}`, 'PAAC_TASK_PROJECT_NOT_FOUND')
    }

    for (const dependencyId of dependencyIds) {
      const dependency = tx
        .select()
        .from(schema.projectTasks)
        .where(eq(schema.projectTasks.id, dependencyId))
        .get()
      if (!dependency || dependency.projectId !== input.projectId) {
        throw new PaacTaskServiceError(
          `Invalid dependency for project task: ${dependencyId}`,
          'PAAC_TASK_INVALID_INPUT',
        )
      }
    }

    tx.insert(schema.projectTasks)
      .values({
        id,
        projectId: input.projectId,
        title,
        description: input.description?.trim() || null,
        status: deriveTaskStatusAfterDependencyCheck(dependencyIds.length === 0),
        kind,
        assigneeAgentId: input.assigneeAgentId ?? null,
        leaseOwner: null,
        leaseExpiresAt: null,
        version: 1,
        createdAt: now,
        updatedAt: now,
        completedAt: null,
      })
      .run()

    for (const dependencyId of dependencyIds) {
      tx.insert(schema.projectTaskDependencies)
        .values({ taskId: id, dependsOnTaskId: dependencyId, createdAt: now })
        .run()
    }

    appendProjectEventInTransaction(tx, {
      projectId: input.projectId,
      taskId: id,
      type: 'task.created',
      actorType: 'system',
      payload: {
        taskId: id,
        title,
        kind,
        status: dependencyIds.length > 0 ? 'WAITING_DEPENDENCY' : 'READY',
        dependsOnTaskIds: dependencyIds,
        assigneeAgentId: input.assigneeAgentId ?? null,
      },
      idempotencyKey: `task.created:${id}`,
    })
  })

  return requireProjectTask(id)
}

export async function claimReadyProjectTask(
  input: ClaimReadyProjectTaskInput,
): Promise<ProjectTaskRow | null> {
  const leaseOwner = normalizeRequired(input.leaseOwner, 'leaseOwner')
  const leaseMs = normalizeLeaseMs(input.leaseMs ?? 15 * 60_000)
  const capabilityTags = normalizeTags(input.capabilityTags)

  return db.transaction((tx) => {
    const tasks = tx
      .select()
      .from(schema.projectTasks)
      .where(and(eq(schema.projectTasks.projectId, input.projectId), eq(schema.projectTasks.status, 'READY')))
      .orderBy(asc(schema.projectTasks.createdAt))
      .all()
    const task = tasks.find((candidate) => isTaskCompatible(candidate.kind, capabilityTags))
    if (!task) return null

    const now = Date.now()
    tx.update(schema.projectTasks)
      .set({
        status: 'RUNNING',
        leaseOwner,
        leaseExpiresAt: now + leaseMs,
        version: task.version + 1,
        updatedAt: now,
      })
      .where(and(eq(schema.projectTasks.id, task.id), eq(schema.projectTasks.version, task.version)))
      .run()

    appendProjectEventInTransaction(tx, {
      projectId: input.projectId,
      taskId: task.id,
      type: 'task.claimed',
      actorType: 'system',
      payload: {
        taskId: task.id,
        leaseOwner,
        leaseExpiresAt: now + leaseMs,
      },
      idempotencyKey: `task.claimed:${task.id}:${task.version}`,
    })

    const claimed = tx.select().from(schema.projectTasks).where(eq(schema.projectTasks.id, task.id)).get()
    if (!claimed) throw new PaacTaskServiceError(`Task not found: ${task.id}`, 'PAAC_TASK_NOT_FOUND')
    return claimed
  })
}

export async function completeProjectTask(
  id: string,
  input: CompleteProjectTaskInput,
): Promise<ProjectTaskRow> {
  return db.transaction((tx) => {
    const task = tx.select().from(schema.projectTasks).where(eq(schema.projectTasks.id, id)).get()
    if (!task) throw new PaacTaskServiceError(`Task not found: ${id}`, 'PAAC_TASK_NOT_FOUND')
    if (!Number.isInteger(input.expectedVersion) || input.expectedVersion !== task.version) {
      throw new PaacTaskServiceError('Task version conflict', 'PAAC_TASK_VERSION_CONFLICT')
    }

    const now = Date.now()
    tx.update(schema.projectTasks)
      .set({
        status: 'COMPLETED',
        leaseOwner: null,
        leaseExpiresAt: null,
        version: task.version + 1,
        updatedAt: now,
        completedAt: now,
      })
      .where(eq(schema.projectTasks.id, id))
      .run()

    const unlockedTaskIds = unlockDownstreamTasks(tx, id, now)

    appendProjectEventInTransaction(tx, {
      projectId: task.projectId,
      taskId: id,
      type: 'task.completed',
      actorType: 'system',
      payload: {
        taskId: id,
        unlockedTaskIds,
      },
      idempotencyKey: `task.completed:${id}:${input.expectedVersion}`,
    })

    const completed = tx.select().from(schema.projectTasks).where(eq(schema.projectTasks.id, id)).get()
    if (!completed) throw new PaacTaskServiceError(`Task not found: ${id}`, 'PAAC_TASK_NOT_FOUND')
    return completed
  })
}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

function unlockDownstreamTasks(tx: Transaction, completedTaskId: string, now: number): string[] {
  const downstreamEdges = tx
    .select()
    .from(schema.projectTaskDependencies)
    .where(eq(schema.projectTaskDependencies.dependsOnTaskId, completedTaskId))
    .all()

  const unlockedTaskIds: string[] = []

  for (const edge of downstreamEdges) {
    const downstream = tx
      .select()
      .from(schema.projectTasks)
      .where(eq(schema.projectTasks.id, edge.taskId))
      .get()
    if (!downstream || downstream.status !== 'WAITING_DEPENDENCY') continue

    const dependencies = tx
      .select()
      .from(schema.projectTaskDependencies)
      .where(eq(schema.projectTaskDependencies.taskId, downstream.id))
      .all()
    const dependencyStatuses = dependencies.map((dependency) => {
      const upstream = tx
        .select()
        .from(schema.projectTasks)
        .where(eq(schema.projectTasks.id, dependency.dependsOnTaskId))
        .get()
      return upstream?.status ?? 'FAILED'
    })
    const nextStatus = deriveRecoveredTaskStatus(dependencyStatuses)
    if (nextStatus !== 'READY') continue

    tx.update(schema.projectTasks)
      .set({
        status: nextStatus,
        version: downstream.version + 1,
        updatedAt: now,
      })
      .where(eq(schema.projectTasks.id, downstream.id))
      .run()
    unlockedTaskIds.push(downstream.id)
  }

  return unlockedTaskIds
}

async function requireProjectTask(id: string): Promise<ProjectTaskRow> {
  const task = await db.query.projectTasks.findFirst({ where: eq(schema.projectTasks.id, id) })
  if (!task) throw new PaacTaskServiceError(`Task not found: ${id}`, 'PAAC_TASK_NOT_FOUND')
  return task
}

function normalizeRequired(value: string, field: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    throw new PaacTaskServiceError(`${field} is required`, 'PAAC_TASK_INVALID_INPUT')
  }
  return trimmed
}

function normalizeLeaseMs(value: number): number {
  if (!Number.isInteger(value) || value <= 0 || value > 24 * 60 * 60_000) {
    throw new PaacTaskServiceError('leaseMs must be a positive integer up to 24h', 'PAAC_TASK_INVALID_INPUT')
  }
  return value
}

function normalizeTags(tags: string[] | undefined): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const tag of tags ?? []) {
    const normalized = tag.trim()
    if (!normalized || seen.has(normalized)) continue
    seen.add(normalized)
    out.push(normalized)
  }
  return out
}

function isTaskCompatible(kind: string, capabilityTags: string[]): boolean {
  if (capabilityTags.length === 0) return true
  const normalizedKind = kind.trim().toLowerCase()
  const requiredTags = new Set<string>([
    normalizedKind,
    'all',
    'general',
    ...taskKindCapabilityHints(normalizedKind),
  ])
  return capabilityTags.some((tag) => requiredTags.has(tag.toLowerCase()))
}

function taskKindCapabilityHints(kind: string): string[] {
  switch (kind) {
    case 'implementation':
      return ['fs', 'bash', 'workspace']
    case 'test':
      return ['bash', 'workspace']
    case 'review':
      return ['fs_read', 'workspace']
    case 'design':
      return ['analysis', 'docs']
    case 'doc':
      return ['write', 'fs_write']
    case 'analysis':
      return ['analysis', 'read']
    default:
      return []
  }
}
