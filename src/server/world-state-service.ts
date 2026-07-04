import { and, desc, eq } from 'drizzle-orm'
import { isDeepStrictEqual } from 'node:util'

import { db, schema } from '@/db/client'
import { AppError } from '@/server/app-error'
import type { ProjectRow, WorldStateItemRow } from '@/db/schema'
import { newId } from '@/server/ids'
import { appendProjectEventInTransaction } from './paac-event-service'

export type WorldStateReconciliationState = WorldStateItemRow['reconciliationState']

export class WorldStateServiceError extends AppError {
  constructor(
    message: string,
    code:
      | 'WORLD_STATE_NOT_FOUND'
      | 'WORLD_STATE_PROJECT_NOT_FOUND'
      | 'WORLD_STATE_VERSION_CONFLICT'
      | 'WORLD_STATE_INVALID_INPUT',
    status: number,
  ) {
    super(message, code, status)
    this.name = 'WorldStateServiceError'
  }
}

function notFound(message: string): never {
  throw new WorldStateServiceError(message, 'WORLD_STATE_NOT_FOUND', 404)
}

function projectNotFound(message: string): never {
  throw new WorldStateServiceError(message, 'WORLD_STATE_PROJECT_NOT_FOUND', 404)
}

function conflict(message: string): never {
  throw new WorldStateServiceError(message, 'WORLD_STATE_VERSION_CONFLICT', 409)
}

function invalidInput(message: string): never {
  throw new WorldStateServiceError(message, 'WORLD_STATE_INVALID_INPUT', 400)
}

export interface UpsertWorldStateInput {
  subjectType: string
  subjectKey: string
  desiredState: Record<string, unknown>
  observedState?: Record<string, unknown>
  expectedVersion?: number
  driftReason?: string | null
}

export interface RecordWorldObservationInput {
  subjectType: string
  subjectKey: string
  observedState: Record<string, unknown>
  expectedVersion?: number
  driftReason?: string | null
}

export interface WorldStateSummary {
  total: number
  desired: number
  observed: number
  drifted: number
  reconciliationState: 'clean' | 'needs_review' | 'drifted'
  driftedSubjects: string[]
}

export interface WorldStateReconciliation {
  project: ProjectRow
  items: WorldStateItemRow[]
  summary: WorldStateSummary
}

export async function listWorldStateItems(projectId: string): Promise<WorldStateItemRow[]> {
  return db.query.worldStateItems.findMany({
    where: eq(schema.worldStateItems.projectId, projectId),
    orderBy: [desc(schema.worldStateItems.updatedAt)],
  })
}

export async function reconcileWorldState(projectId: string): Promise<WorldStateReconciliation> {
  const [project, items] = await Promise.all([requireProject(projectId), listWorldStateItems(projectId)])
  return {
    project,
    items,
    summary: summarizeWorldStateItems(items),
  }
}

export async function upsertDesiredWorldState(
  projectId: string,
  input: UpsertWorldStateInput,
): Promise<WorldStateItemRow> {
  const normalized = normalizeUpsertInput(input)
  const now = Date.now()

  return db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, projectId)).get()
    if (!project) {
      projectNotFound(`Project not found: ${projectId}`)
    }

    const current = findWorldStateRow(tx, projectId, normalized.subjectType, normalized.subjectKey)
    if (current && input.expectedVersion !== undefined && input.expectedVersion !== current.version) {
      conflict('WORLD_STATE_VERSION_CONFLICT')
    }

    const nextObservedState = normalized.observedState ?? current?.observedState ?? {}
    const nextObservedAt = normalized.observedState ? now : current?.observedAt ?? null
    const reconciliationState = deriveWorldStateState(normalized.desiredState, nextObservedState, nextObservedAt)
    const driftReason = reconcileDriftReason(
      normalized.driftReason ?? current?.driftReason ?? null,
      normalized.desiredState,
      nextObservedState,
      nextObservedAt,
      reconciliationState,
      normalized.subjectType,
      normalized.subjectKey,
    )
    const row = {
      id: current?.id ?? newId('wst'),
      projectId,
      subjectType: normalized.subjectType,
      subjectKey: normalized.subjectKey,
      desiredState: normalized.desiredState,
      observedState: nextObservedState,
      reconciliationState,
      driftReason,
      version: current ? current.version + 1 : 1,
      createdAt: current?.createdAt ?? now,
      updatedAt: now,
      observedAt: nextObservedAt,
      reconciledAt: now,
    }

    if (current) {
      tx
        .update(schema.worldStateItems)
        .set({
          desiredState: row.desiredState,
          observedState: row.observedState,
          reconciliationState: row.reconciliationState,
          driftReason: row.driftReason,
          version: row.version,
          updatedAt: row.updatedAt,
          observedAt: row.observedAt,
          reconciledAt: row.reconciledAt,
        })
        .where(eq(schema.worldStateItems.id, current.id))
        .run()
    } else {
      tx.insert(schema.worldStateItems).values(row).run()
    }

    appendProjectEventInTransaction(tx, {
      projectId,
      type: current ? 'world_state.desired.updated' : 'world_state.desired.recorded',
      actorType: 'system',
      payload: {
        subjectType: row.subjectType,
        subjectKey: row.subjectKey,
        desiredState: row.desiredState,
        observedState: row.observedState,
        reconciliationState: row.reconciliationState,
        driftReason: row.driftReason,
        expectedVersion: input.expectedVersion ?? null,
      },
      idempotencyKey: `world_state.desired:${projectId}:${row.subjectType}:${row.subjectKey}:${row.version}`,
    })

    return requireWorldStateRow(tx, row.id)
  })
}

export async function recordWorldObservation(
  projectId: string,
  input: RecordWorldObservationInput,
): Promise<WorldStateItemRow> {
  const normalized = normalizeObservationInput(input)
  const now = Date.now()

  return db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, projectId)).get()
    if (!project) {
      projectNotFound(`Project not found: ${projectId}`)
    }

    const current = findWorldStateRow(tx, projectId, normalized.subjectType, normalized.subjectKey)
    if (!current) {
      notFound(`World state not found for ${normalized.subjectType}:${normalized.subjectKey}`)
    }
    if (input.expectedVersion !== undefined && input.expectedVersion !== current.version) {
      conflict('WORLD_STATE_VERSION_CONFLICT')
    }

    const reconciliationState = deriveWorldStateState(current.desiredState, normalized.observedState, now)
    const driftReason = reconcileDriftReason(
      normalized.driftReason ?? current.driftReason ?? null,
      current.desiredState,
      normalized.observedState,
      now,
      reconciliationState,
      normalized.subjectType,
      normalized.subjectKey,
    )
    const nextVersion = current.version + 1

    tx
      .update(schema.worldStateItems)
      .set({
        observedState: normalized.observedState,
        reconciliationState,
        driftReason,
        version: nextVersion,
        updatedAt: now,
        observedAt: now,
        reconciledAt: now,
      })
      .where(eq(schema.worldStateItems.id, current.id))
      .run()

    appendProjectEventInTransaction(tx, {
      projectId,
      type: 'world_state.observed.recorded',
      actorType: 'system',
      payload: {
        subjectType: current.subjectType,
        subjectKey: current.subjectKey,
        observedState: normalized.observedState,
        reconciliationState,
        driftReason,
        expectedVersion: input.expectedVersion ?? null,
      },
      idempotencyKey: `world_state.observed:${projectId}:${current.subjectType}:${current.subjectKey}:${nextVersion}`,
    })

    return requireWorldStateRow(tx, current.id)
  })
}

export async function summarizeWorldState(projectId: string): Promise<WorldStateSummary> {
  const items = await listWorldStateItems(projectId)
  return summarizeWorldStateItems(items)
}

export function summarizeWorldStateItems(items: WorldStateItemRow[]): WorldStateSummary {
  const summary: WorldStateSummary = {
    total: items.length,
    desired: 0,
    observed: 0,
    drifted: 0,
    reconciliationState: 'clean',
    driftedSubjects: [],
  }

  for (const item of items) {
    summary[item.reconciliationState] += 1
    if (item.reconciliationState === 'drifted') {
      summary.driftedSubjects.push(`${item.subjectType}:${item.subjectKey}`)
    }
  }

  if (summary.drifted > 0) {
    summary.reconciliationState = 'drifted'
  } else if (summary.desired > 0) {
    summary.reconciliationState = 'needs_review'
  }

  return summary
}

function findWorldStateRow(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  projectId: string,
  subjectType: string,
  subjectKey: string,
): WorldStateItemRow | undefined {
  return tx
    .select()
    .from(schema.worldStateItems)
    .where(
      and(
        eq(schema.worldStateItems.projectId, projectId),
        eq(schema.worldStateItems.subjectType, subjectType),
        eq(schema.worldStateItems.subjectKey, subjectKey),
      ),
    )
    .get()
}

function requireWorldStateRow(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  id: string,
): WorldStateItemRow {
  const row = tx.select().from(schema.worldStateItems).where(eq(schema.worldStateItems.id, id)).get()
  if (!row) notFound(`World state not found: ${id}`)
  return row
}

function deriveWorldStateState(
  desiredState: Record<string, unknown>,
  observedState: Record<string, unknown>,
  observedAt: number | null,
): WorldStateReconciliationState {
  if (observedAt === null) return 'desired'
  return isDeepStrictEqual(desiredState, observedState) ? 'observed' : 'drifted'
}

function reconcileDriftReason(
  explicitReason: string | null,
  desiredState: Record<string, unknown>,
  observedState: Record<string, unknown>,
  observedAt: number | null,
  reconciliationState: WorldStateReconciliationState,
  subjectType: string,
  subjectKey: string,
): string | null {
  if (reconciliationState === 'observed') return null
  if (reconciliationState === 'desired') {
    return explicitReason ?? `No observation recorded for ${subjectType}:${subjectKey}`
  }
  if (explicitReason) return explicitReason
  return `Observed state does not match desired state for ${subjectType}:${subjectKey}`
}

function normalizeUpsertInput(input: UpsertWorldStateInput) {
  return {
    subjectType: normalizeRequired(input.subjectType, 'subjectType'),
    subjectKey: normalizeRequired(input.subjectKey, 'subjectKey'),
    desiredState: normalizeWorldStateObject(input.desiredState, 'desiredState'),
    observedState:
      input.observedState === undefined ? undefined : normalizeWorldStateObject(input.observedState, 'observedState'),
    driftReason: normalizeOptionalString(input.driftReason),
  }
}

function normalizeObservationInput(input: RecordWorldObservationInput) {
  return {
    subjectType: normalizeRequired(input.subjectType, 'subjectType'),
    subjectKey: normalizeRequired(input.subjectKey, 'subjectKey'),
    observedState: normalizeWorldStateObject(input.observedState, 'observedState'),
    driftReason: normalizeOptionalString(input.driftReason),
  }
}

function normalizeRequired(value: string, field: string): string {
  const trimmed = value.trim()
  if (!trimmed) invalidInput(`${field} is required`)
  return trimmed
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function normalizeWorldStateObject(value: Record<string, unknown>, field: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    invalidInput(`${field} must be an object`)
  }
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>
}

async function requireProject(projectId: string): Promise<ProjectRow> {
  const project = await db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) })
  if (!project) {
    projectNotFound(`Project not found: ${projectId}`)
  }
  return project
}
