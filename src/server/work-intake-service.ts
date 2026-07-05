import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { AppError } from '@/server/app-error'
import type { WorkIntakeItemRow } from '@/db/schema'
import { newId } from '@/server/ids'

import { appendProjectEventInTransaction } from './paac-event-service'

export type WorkIntakePriority = WorkIntakeItemRow['priority']
export type WorkIntakeCadence = WorkIntakeItemRow['cadence']
export type WorkIntakeStatus = WorkIntakeItemRow['status']
export type WorkIntakeSourceType = WorkIntakeItemRow['sourceType']

export class WorkIntakeServiceError extends AppError {
  constructor(
    message: string,
    code:
      | 'WORK_INTAKE_NOT_FOUND'
      | 'WORK_INTAKE_PROJECT_NOT_FOUND'
      | 'WORK_INTAKE_VERSION_CONFLICT'
      | 'WORK_INTAKE_INVALID_INPUT',
    status: number,
  ) {
    super(message, code, status)
    this.name = 'WorkIntakeServiceError'
  }
}

function notFound(message: string): never {
  throw new WorkIntakeServiceError(message, 'WORK_INTAKE_NOT_FOUND', 404)
}

function projectNotFound(message: string): never {
  throw new WorkIntakeServiceError(message, 'WORK_INTAKE_PROJECT_NOT_FOUND', 404)
}

function conflict(message: string): never {
  throw new WorkIntakeServiceError(message, 'WORK_INTAKE_VERSION_CONFLICT', 409)
}

function invalidInput(message: string): never {
  throw new WorkIntakeServiceError(message, 'WORK_INTAKE_INVALID_INPUT', 400)
}

export interface CreateWorkIntakeInput {
  title: string
  description?: string | null
  sourceType?: WorkIntakeSourceType
  priority?: WorkIntakePriority
  cadence?: WorkIntakeCadence
  ownerId?: string
  notes?: string | null
}

export interface UpdateWorkIntakeInput {
  expectedVersion: number
  title?: string
  description?: string | null
  sourceType?: WorkIntakeSourceType
  priority?: WorkIntakePriority
  cadence?: WorkIntakeCadence
  status?: WorkIntakeStatus
  ownerId?: string
  notes?: string | null
}

export interface WorkIntakeReadiness {
  status: 'BLOCKED' | 'READY'
  reason: string | null
  totalItems: number
  openItems: number
  highestPriority: WorkIntakePriority | null
  cadence: WorkIntakeCadence | null
  prioritySummary: Record<WorkIntakePriority, number>
  sourceTypeSummary: Record<WorkIntakeSourceType, number>
  statusSummary: Record<WorkIntakeStatus, number>
  blockers: string[]
  nextStep: string
}

export async function listWorkIntakeItems(projectId: string): Promise<WorkIntakeItemRow[]> {
  return db.query.workIntakeItems.findMany({
    where: eq(schema.workIntakeItems.projectId, projectId),
    orderBy: [desc(schema.workIntakeItems.createdAt)],
  })
}

export async function createWorkIntakeItem(projectId: string, input: CreateWorkIntakeInput): Promise<WorkIntakeItemRow> {
  const normalized = normalizeCreateInput(input)
  const now = Date.now()
  const id = newId('wki')

  db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, projectId)).get()
    if (!project) {
      projectNotFound(`Project not found: ${projectId}`)
    }

    tx.insert(schema.workIntakeItems)
      .values({
        id,
        projectId,
        title: normalized.title,
        description: normalized.description,
        sourceType: normalized.sourceType,
        priority: normalized.priority,
        cadence: normalized.cadence,
        status: 'NEW',
        ownerId: normalized.ownerId,
        notes: normalized.notes,
        linkedTaskId: null,
        version: 1,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    appendProjectEventInTransaction(tx, {
      projectId,
      type: 'work_intake.created',
      actorType: 'system',
      payload: {
        workIntakeItemId: id,
        title: normalized.title,
        sourceType: normalized.sourceType,
        priority: normalized.priority,
        cadence: normalized.cadence,
        ownerId: normalized.ownerId,
      },
      idempotencyKey: `work_intake.created:${projectId}:${id}`,
    })
  })

  return requireWorkIntakeItem(id)
}

export async function updateWorkIntakeItem(
  id: string,
  input: UpdateWorkIntakeInput,
  projectId?: string,
): Promise<WorkIntakeItemRow> {
  const current = await requireWorkIntakeItem(id)
  if (projectId !== undefined && current.projectId !== projectId) {
    notFound(`Work intake item not found: ${id}`)
  }
  if (!Number.isInteger(input.expectedVersion) || input.expectedVersion !== current.version) {
    conflict('WORK_INTAKE_VERSION_CONFLICT')
  }

  const normalized = normalizeUpdateInput(input)
  const now = Date.now()

  db.transaction((tx) => {
    tx
      .update(schema.workIntakeItems)
      .set({
        title: normalized.title ?? current.title,
        description: normalized.description ?? current.description,
        sourceType: normalized.sourceType ?? current.sourceType,
        priority: normalized.priority ?? current.priority,
        cadence: normalized.cadence ?? current.cadence,
        status: normalized.status ?? current.status,
        ownerId: normalized.ownerId ?? current.ownerId,
        notes: normalized.notes ?? current.notes,
        version: current.version + 1,
        updatedAt: now,
      })
      .where(eq(schema.workIntakeItems.id, id))
      .run()

    appendProjectEventInTransaction(tx, {
      projectId: current.projectId,
      type: 'work_intake.updated',
      actorType: 'system',
      payload: {
        workIntakeItemId: id,
        expectedVersion: input.expectedVersion,
        patch: {
          ...(normalized.title !== undefined ? { title: normalized.title } : {}),
          ...(normalized.description !== undefined ? { description: normalized.description } : {}),
          ...(normalized.sourceType !== undefined ? { sourceType: normalized.sourceType } : {}),
          ...(normalized.priority !== undefined ? { priority: normalized.priority } : {}),
          ...(normalized.cadence !== undefined ? { cadence: normalized.cadence } : {}),
          ...(normalized.status !== undefined ? { status: normalized.status } : {}),
          ...(normalized.ownerId !== undefined ? { ownerId: normalized.ownerId } : {}),
          ...(normalized.notes !== undefined ? { notes: normalized.notes } : {}),
        },
      },
      idempotencyKey: `work_intake.updated:${id}:${current.version}`,
    })
  })

  return requireWorkIntakeItem(id)
}

export async function getWorkIntakeReadiness(projectId: string): Promise<WorkIntakeReadiness> {
  const items = await listWorkIntakeItems(projectId)
  if (items.length === 0) {
    return {
      status: 'BLOCKED',
      reason: 'Work intake is empty',
      totalItems: 0,
      openItems: 0,
      highestPriority: null,
      cadence: null,
      prioritySummary: { P0: 0, P1: 0, P2: 0, P3: 0 },
      sourceTypeSummary: { idea: 0, user: 0, issue: 0, ops: 0, approval: 0 },
      statusSummary: { NEW: 0, ACCEPTED: 0, DEFERRED: 0, CONVERTED: 0 },
      blockers: ['Work intake is empty'],
      nextStep: 'Capture incoming work items, assign an owner, and define cadence before starting execution.',
    }
  }

  const openItems = items.filter((item) => item.status === 'NEW' || item.status === 'ACCEPTED')
  const highestPriority = findHighestPriority(items)
  const cadence = findCadence(items)
  const blocked = openItems.some((item) => item.priority === 'P0' && item.status === 'NEW' && !normalizeOptionalString(item.ownerId))
  const prioritySummary = summarizeBy(items, ['P0', 'P1', 'P2', 'P3'], (item) => item.priority)
  const sourceTypeSummary = summarizeBy(items, ['idea', 'user', 'issue', 'ops', 'approval'], (item) => item.sourceType)
  const statusSummary = summarizeBy(items, ['NEW', 'ACCEPTED', 'DEFERRED', 'CONVERTED'], (item) => item.status)
  const blockers = blocked ? ['P0 intake items require an owner before execution'] : []

  return {
    status: blocked ? 'BLOCKED' : 'READY',
    reason: blocked ? blockers[0] : null,
    totalItems: items.length,
    openItems: openItems.length,
    highestPriority,
    cadence,
    prioritySummary,
    sourceTypeSummary,
    statusSummary,
    blockers,
    nextStep: blocked
      ? 'Assign an owner to the P0 intake item and keep work flowing through the intake queue.'
      : 'Work intake is launch-ready. Continue accepting, prioritizing, and converting items into execution.',
  }
}

function normalizeCreateInput(input: CreateWorkIntakeInput) {
  return {
    title: normalizeRequired(input.title, 'title'),
    description: normalizeOptionalString(input.description),
    sourceType: input.sourceType ?? 'idea',
    priority: input.priority ?? 'P2',
    cadence: input.cadence ?? 'ad-hoc',
    ownerId: normalizeOptionalString(input.ownerId) ?? 'local-user',
    notes: normalizeOptionalString(input.notes),
  }
}

function normalizeUpdateInput(input: UpdateWorkIntakeInput) {
  return {
    title: input.title !== undefined ? normalizeRequired(input.title, 'title') : undefined,
    description: input.description !== undefined ? normalizeOptionalString(input.description) : undefined,
    sourceType: input.sourceType,
    priority: input.priority,
    cadence: input.cadence,
    status: input.status,
    ownerId: input.ownerId !== undefined ? normalizeOptionalString(input.ownerId) ?? 'local-user' : undefined,
    notes: input.notes !== undefined ? normalizeOptionalString(input.notes) : undefined,
  }
}

function findHighestPriority(items: WorkIntakeItemRow[]): WorkIntakePriority | null {
  const values: WorkIntakePriority[] = ['P0', 'P1', 'P2', 'P3']
  for (const priority of values) {
    if (items.some((item) => item.priority === priority)) return priority
  }
  return null
}

function findCadence(items: WorkIntakeItemRow[]): WorkIntakeCadence | null {
  const values: WorkIntakeCadence[] = ['ad-hoc', 'daily', 'weekly', 'sprint']
  for (const cadence of values) {
    if (items.some((item) => item.cadence === cadence)) return cadence
  }
  return null
}

function summarizeBy<T extends string>(
  items: WorkIntakeItemRow[],
  keys: readonly T[],
  selector: (item: WorkIntakeItemRow) => string,
): Record<T, number> {
  return Object.fromEntries(keys.map((key) => [key, items.filter((item) => selector(item) === key).length])) as Record<T, number>
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function normalizeRequired(value: string, field: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    invalidInput(`WORK_INTAKE_INVALID_INPUT: ${field} is required`)
  }
  return trimmed
}

async function requireWorkIntakeItem(id: string): Promise<WorkIntakeItemRow> {
  const item = await db.query.workIntakeItems.findFirst({ where: eq(schema.workIntakeItems.id, id) })
  if (!item) notFound(`Work intake item not found: ${id}`)
  return item
}
