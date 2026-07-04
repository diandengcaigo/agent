import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectRow } from '@/db/schema'
import { newProjectId } from '@/server/ids'
import { appendProjectEventInTransaction } from './paac-event-service'

export type ProjectStatus = ProjectRow['status']

export class ProjectServiceError extends Error {
  constructor(
    message: string,
    public readonly code: 'PROJECT_NOT_FOUND' | 'PROJECT_VERSION_CONFLICT' | 'PROJECT_INVALID_INPUT' | 'PROJECT_INVALID_TRANSITION',
  ) {
    super(message)
    this.name = 'ProjectServiceError'
  }
}

export interface CreateProjectInput {
  name: string
  goal: string
  primaryConversationId?: string | null
  autonomyLevel?: number
  budgetTokens?: number | null
  budgetCostMicros?: number | null
}

export interface UpdateProjectInput {
  expectedVersion: number
  name?: string
  goal?: string
  autonomyLevel?: number
  budgetTokens?: number | null
  budgetCostMicros?: number | null
  primaryConversationId?: string | null
}

export interface TransitionProjectInput {
  expectedVersion: number
  status: ProjectStatus
  reason?: string | null
}

const TERMINAL_STATUSES = new Set<ProjectStatus>(['COMPLETED', 'TERMINATED'])
const ALLOWED_TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  DRAFT: ['DISCOVERY', 'PLANNING', 'TERMINATED'],
  DISCOVERY: ['PLANNING', 'PAUSED', 'FAILED', 'TERMINATED'],
  PLANNING: ['EXECUTING', 'AWAITING_APPROVAL', 'PAUSED', 'FAILED', 'TERMINATED'],
  EXECUTING: ['VERIFYING', 'AWAITING_APPROVAL', 'PAUSED', 'FAILED', 'TERMINATED'],
  VERIFYING: ['DEPLOYING', 'COMPLETED', 'PAUSED', 'FAILED', 'TERMINATED'],
  AWAITING_APPROVAL: ['PLANNING', 'EXECUTING', 'DEPLOYING', 'PAUSED', 'TERMINATED'],
  DEPLOYING: ['COMPLETED', 'PAUSED', 'FAILED', 'TERMINATED'],
  PAUSED: ['DISCOVERY', 'PLANNING', 'EXECUTING', 'VERIFYING', 'DEPLOYING', 'TERMINATED'],
  FAILED: ['PLANNING', 'TERMINATED'],
  COMPLETED: [],
  TERMINATED: [],
}

export async function listProjects(): Promise<ProjectRow[]> {
  return db.query.projects.findMany({ orderBy: [desc(schema.projects.updatedAt)] })
}

export async function getProject(id: string): Promise<ProjectRow | undefined> {
  return db.query.projects.findFirst({ where: eq(schema.projects.id, id) })
}

export async function createProject(input: CreateProjectInput): Promise<ProjectRow> {
  const name = normalizeRequired(input.name, 'name')
  const goal = normalizeRequired(input.goal, 'goal')
  const autonomyLevel = normalizeAutonomy(input.autonomyLevel ?? 1)
  const budgetTokens = normalizeOptionalNonnegativeInteger(input.budgetTokens, 'budgetTokens')
  const budgetCostMicros = normalizeOptionalNonnegativeInteger(input.budgetCostMicros, 'budgetCostMicros')
  const now = Date.now()
  const id = newProjectId()

  db.transaction((tx) => {
    if (input.primaryConversationId) {
      const conversation = tx
        .select()
        .from(schema.conversations)
        .where(eq(schema.conversations.id, input.primaryConversationId))
        .get()
      if (!conversation) {
        throw new ProjectServiceError('PROJECT_INVALID_INPUT: primary conversation not found', 'PROJECT_INVALID_INPUT')
      }
    }

    tx.insert(schema.projects)
      .values({
        id,
        name,
        goal,
        status: 'DRAFT',
        statusReason: null,
        primaryConversationId: input.primaryConversationId ?? null,
        workspaceId: null,
        ownerId: 'local-user',
        autonomyLevel,
        budgetTokens,
        budgetCostMicros,
        spentTokens: 0,
        spentCostMicros: 0,
        version: 1,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    if (input.primaryConversationId) {
      tx.update(schema.conversations)
        .set({ projectId: id, updatedAt: now })
        .where(eq(schema.conversations.id, input.primaryConversationId))
        .run()
    }

    appendProjectEventInTransaction(tx, {
      projectId: id,
      type: 'project.created',
      actorType: 'system',
      payload: {
        name,
        goal,
        autonomyLevel,
        budgetTokens,
        budgetCostMicros,
        primaryConversationId: input.primaryConversationId ?? null,
      },
      idempotencyKey: `project.created:${id}`,
    })
  })

  return requireProject(id)
}

export async function updateProject(id: string, input: UpdateProjectInput): Promise<ProjectRow> {
  const current = await requireProject(id)
  assertExpectedVersion(current, input.expectedVersion)
  const now = Date.now()
  const patch: Partial<typeof schema.projects.$inferInsert> = {
    version: current.version + 1,
    updatedAt: now,
  }

  if (input.name !== undefined) patch.name = normalizeRequired(input.name, 'name')
  if (input.goal !== undefined) patch.goal = normalizeRequired(input.goal, 'goal')
  if (input.autonomyLevel !== undefined) patch.autonomyLevel = normalizeAutonomy(input.autonomyLevel)
  if (input.budgetTokens !== undefined) {
    patch.budgetTokens = normalizeOptionalNonnegativeInteger(input.budgetTokens, 'budgetTokens')
  }
  if (input.budgetCostMicros !== undefined) {
    patch.budgetCostMicros = normalizeOptionalNonnegativeInteger(input.budgetCostMicros, 'budgetCostMicros')
  }
  if (input.primaryConversationId !== undefined) {
    patch.primaryConversationId = input.primaryConversationId
  }

  db.transaction((tx) => {
    if (input.primaryConversationId) {
      const conversation = tx
        .select()
        .from(schema.conversations)
        .where(eq(schema.conversations.id, input.primaryConversationId))
        .get()
      if (!conversation) {
        throw new ProjectServiceError('PROJECT_INVALID_INPUT: primary conversation not found', 'PROJECT_INVALID_INPUT')
      }
    }

    tx.update(schema.projects).set(patch).where(eq(schema.projects.id, id)).run()
    if (input.primaryConversationId) {
      tx.update(schema.conversations)
        .set({ projectId: id, updatedAt: now })
        .where(eq(schema.conversations.id, input.primaryConversationId))
        .run()
    }

    appendProjectEventInTransaction(tx, {
      projectId: id,
      type: 'project.updated',
      actorType: 'system',
      payload: {
        expectedVersion: input.expectedVersion,
        patch: {
          ...(input.name !== undefined ? { name: patch.name } : {}),
          ...(input.goal !== undefined ? { goal: patch.goal } : {}),
          ...(input.autonomyLevel !== undefined ? { autonomyLevel: patch.autonomyLevel } : {}),
          ...(input.budgetTokens !== undefined ? { budgetTokens: patch.budgetTokens } : {}),
          ...(input.budgetCostMicros !== undefined ? { budgetCostMicros: patch.budgetCostMicros } : {}),
          ...(input.primaryConversationId !== undefined ? { primaryConversationId: patch.primaryConversationId } : {}),
        },
      },
      idempotencyKey: `project.updated:${id}:${current.version}`,
    })
  })

  return requireProject(id)
}

export async function transitionProject(id: string, input: TransitionProjectInput): Promise<ProjectRow> {
  const current = await requireProject(id)
  assertExpectedVersion(current, input.expectedVersion)
  if (!isLegalTransition(current.status, input.status)) {
    throw new ProjectServiceError(
      `PROJECT_INVALID_TRANSITION: ${current.status} -> ${input.status}`,
      'PROJECT_INVALID_TRANSITION',
    )
  }

  const now = Date.now()
  await db.transaction((tx) => {
    tx
      .update(schema.projects)
      .set({
        status: input.status,
        statusReason: input.reason ?? null,
        version: current.version + 1,
        updatedAt: now,
      })
      .where(eq(schema.projects.id, id))
      .run()

    appendProjectEventInTransaction(tx, {
      projectId: id,
      type: 'project.transitioned',
      actorType: 'system',
      payload: {
        fromStatus: current.status,
        toStatus: input.status,
        reason: input.reason ?? null,
        expectedVersion: input.expectedVersion,
      },
      idempotencyKey: `project.transitioned:${id}:${current.version}:${input.status}`,
    })
  })

  return requireProject(id)
}

async function requireProject(id: string): Promise<ProjectRow> {
  const project = await getProject(id)
  if (!project) throw new ProjectServiceError(`PROJECT_NOT_FOUND: ${id}`, 'PROJECT_NOT_FOUND')
  return project
}

function assertExpectedVersion(project: ProjectRow, expectedVersion: number): void {
  if (!Number.isInteger(expectedVersion) || expectedVersion !== project.version) {
    throw new ProjectServiceError('PROJECT_VERSION_CONFLICT', 'PROJECT_VERSION_CONFLICT')
  }
}

function isLegalTransition(from: ProjectStatus, to: ProjectStatus): boolean {
  if (from === to) return !TERMINAL_STATUSES.has(from)
  return ALLOWED_TRANSITIONS[from].includes(to)
}

function normalizeRequired(value: string, field: string): string {
  const trimmed = value.trim()
  if (!trimmed) throw new ProjectServiceError(`PROJECT_INVALID_INPUT: ${field} is required`, 'PROJECT_INVALID_INPUT')
  return trimmed
}

function normalizeAutonomy(value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > 3) {
    throw new ProjectServiceError('PROJECT_INVALID_INPUT: autonomyLevel must be 0-3', 'PROJECT_INVALID_INPUT')
  }
  return value
}

function normalizeOptionalNonnegativeInteger(value: number | null | undefined, field: string): number | null {
  if (value === undefined || value === null) return null
  if (!Number.isInteger(value) || value < 0) {
    throw new ProjectServiceError(`PROJECT_INVALID_INPUT: ${field} must be a nonnegative integer`, 'PROJECT_INVALID_INPUT')
  }
  return value
}
