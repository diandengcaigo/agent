import { and, asc, desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { AppError } from '@/server/app-error'
import type { SharedResourceReservationRow } from '@/db/schema'
import { newId } from './ids'

export type SharedResourceStatus = 'queued' | 'admitted' | 'released' | 'denied'
export type SharedResourceType = 'worktree' | 'db_migration' | 'browser_session' | 'cloud_resource' | 'api_quota'
export type SharedResourceScopeType = 'project' | 'conversation' | 'workflow' | 'task' | 'agent'

export interface CreateSharedResourceReservationInput {
  projectId: string
  scopeType: SharedResourceScopeType
  scopeKey: string
  resourceType: SharedResourceType
  resourceKey: string
  ownerId: string
  budgetUnits?: number
  leaseMs?: number
  reason?: string | null
}

export interface RenewSharedResourceReservationInput {
  id: string
  leaseMs?: number
  reason?: string | null
}

export interface ReleaseSharedResourceReservationInput {
  id: string
  reason?: string | null
}

export interface SharedResourceSummary {
  total: number
  queued: number
  admitted: number
  released: number
  denied: number
  activeProjects: number
  byResourceType: Record<SharedResourceType, number>
  queueDepthByResourceType: Record<SharedResourceType, number>
}

export interface SharedResourceArbitrationGraph {
  reservations: SharedResourceReservationRow[]
  summary: SharedResourceSummary
}

export class SharedResourceArbitrationServiceError extends AppError {}

function invalidInput(message: string): never {
  throw new SharedResourceArbitrationServiceError(message, 'SHARED_RESOURCE_INVALID_INPUT', 400)
}

function notFound(message: string): never {
  throw new SharedResourceArbitrationServiceError(message, 'SHARED_RESOURCE_NOT_FOUND', 404)
}

function conflict(message: string): never {
  throw new SharedResourceArbitrationServiceError(message, 'SHARED_RESOURCE_CONFLICT', 409)
}

export async function listSharedResourceReservations(
  resourceType?: SharedResourceType,
): Promise<SharedResourceReservationRow[]> {
  return db.query.sharedResourceReservations.findMany({
    where: resourceType ? eq(schema.sharedResourceReservations.resourceType, resourceType) : undefined,
    orderBy: [desc(schema.sharedResourceReservations.createdAt)],
  })
}

export async function createSharedResourceReservation(
  input: CreateSharedResourceReservationInput,
): Promise<SharedResourceReservationRow> {
  const normalized = normalizeCreateInput(input)
  const now = Date.now()

  return db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, normalized.projectId)).get()
    if (!project) {
      notFound(`Project not found: ${normalized.projectId}`)
    }

    const activeConflict = findActiveConflict(tx, normalized.resourceType, normalized.resourceKey, now)
    const admitted = !activeConflict
    const id = newId('srr')
    tx
      .insert(schema.sharedResourceReservations)
      .values({
        id,
        projectId: normalized.projectId,
        scopeType: normalized.scopeType,
        scopeKey: normalized.scopeKey,
        resourceType: normalized.resourceType,
        resourceKey: normalized.resourceKey,
        ownerId: normalized.ownerId,
        budgetUnits: normalized.budgetUnits,
        status: admitted ? 'admitted' : 'queued',
        queueOrder: now,
        leaseExpiresAt: admitted ? now + normalized.leaseMs : null,
        admittedAt: admitted ? now : null,
        releasedAt: null,
        decisionReason: activeConflict
          ? normalized.reason ?? `Queued behind active ${normalized.resourceType}:${normalized.resourceKey}`
          : normalized.reason,
        version: 1,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    tx
      .insert(schema.sharedResourceArbitrationEvents)
      .values({
        id: newId('sre'),
        projectId: normalized.projectId,
        reservationId: id,
        scopeType: normalized.scopeType,
        scopeKey: normalized.scopeKey,
        resourceType: normalized.resourceType,
        resourceKey: normalized.resourceKey,
        eventType: 'requested',
        ownerId: normalized.ownerId,
        budgetUnits: normalized.budgetUnits,
        leaseExpiresAt: admitted ? now + normalized.leaseMs : null,
        reason: normalized.reason ?? null,
        details: {
          admittedImmediately: admitted,
          conflictReservationId: activeConflict?.id ?? null,
          leaseMs: normalized.leaseMs,
        },
        createdAt: now,
      })
      .run()

    if (admitted) {
      tx
        .insert(schema.sharedResourceArbitrationEvents)
        .values({
          id: newId('sre'),
          projectId: normalized.projectId,
          reservationId: id,
          scopeType: normalized.scopeType,
          scopeKey: normalized.scopeKey,
          resourceType: normalized.resourceType,
          resourceKey: normalized.resourceKey,
          eventType: 'admitted',
          ownerId: normalized.ownerId,
          budgetUnits: normalized.budgetUnits,
          leaseExpiresAt: now + normalized.leaseMs,
          reason: normalized.reason ?? null,
          details: { admittedImmediately: true },
          createdAt: now,
        })
        .run()
    }

    return requireReservationRow(tx, id)
  })
}

export async function renewSharedResourceReservation(
  input: RenewSharedResourceReservationInput,
): Promise<SharedResourceReservationRow> {
  const normalized = normalizeRenewInput(input)
  const now = Date.now()

  return db.transaction((tx) => {
    const current = requireReservationRow(tx, normalized.id)
    if (current.status !== 'admitted') {
      conflict('Shared resource reservation is not admitted')
    }
    const leaseExpiresAt = now + normalized.leaseMs
    tx
      .update(schema.sharedResourceReservations)
      .set({
        leaseExpiresAt,
        decisionReason: normalized.reason ?? current.decisionReason,
        version: current.version + 1,
        updatedAt: now,
      })
      .where(eq(schema.sharedResourceReservations.id, current.id))
      .run()
    tx
      .insert(schema.sharedResourceArbitrationEvents)
      .values({
        id: newId('sre'),
        projectId: current.projectId,
        reservationId: current.id,
        scopeType: current.scopeType,
        scopeKey: current.scopeKey,
        resourceType: current.resourceType,
        resourceKey: current.resourceKey,
        eventType: 'renewed',
        ownerId: current.ownerId,
        budgetUnits: current.budgetUnits,
        leaseExpiresAt,
        reason: normalized.reason ?? null,
        details: { leaseMs: normalized.leaseMs },
        createdAt: now,
      })
      .run()
    return requireReservationRow(tx, current.id)
  })
}

export async function releaseSharedResourceReservation(
  input: ReleaseSharedResourceReservationInput,
): Promise<SharedResourceReservationRow> {
  const normalized = normalizeReleaseInput(input)
  const now = Date.now()

  return db.transaction((tx) => {
    const current = requireReservationRow(tx, normalized.id)
    if (current.status !== 'admitted' && current.status !== 'queued') {
      conflict('Shared resource reservation cannot be released')
    }
    tx
      .update(schema.sharedResourceReservations)
      .set({
        status: 'released',
        releasedAt: now,
        leaseExpiresAt: now,
        decisionReason: normalized.reason ?? current.decisionReason,
        version: current.version + 1,
        updatedAt: now,
      })
      .where(eq(schema.sharedResourceReservations.id, current.id))
      .run()
    tx
      .insert(schema.sharedResourceArbitrationEvents)
      .values({
        id: newId('sre'),
        projectId: current.projectId,
        reservationId: current.id,
        scopeType: current.scopeType,
        scopeKey: current.scopeKey,
        resourceType: current.resourceType,
        resourceKey: current.resourceKey,
        eventType: 'released',
        ownerId: current.ownerId,
        budgetUnits: current.budgetUnits,
        leaseExpiresAt: now,
        reason: normalized.reason ?? null,
        details: { released: true },
        createdAt: now,
      })
      .run()

    const promoted = promoteNextQueuedReservation(tx, current.resourceType, current.resourceKey, now)
    return promoted ?? requireReservationRow(tx, current.id)
  })
}

export async function summarizeSharedResourceReservations(
  resourceType?: SharedResourceType,
): Promise<SharedResourceSummary> {
  const reservations = await listSharedResourceReservations(resourceType)
  return summarizeSharedResourceReservationsList(reservations)
}

export function summarizeSharedResourceReservationsList(
  reservations: SharedResourceReservationRow[],
): SharedResourceSummary {
  const summary: SharedResourceSummary = {
    total: reservations.length,
    queued: 0,
    admitted: 0,
    released: 0,
    denied: 0,
    activeProjects: 0,
    byResourceType: { worktree: 0, db_migration: 0, browser_session: 0, cloud_resource: 0, api_quota: 0 },
    queueDepthByResourceType: { worktree: 0, db_migration: 0, browser_session: 0, cloud_resource: 0, api_quota: 0 },
  }

  const activeProjects = new Set<string>()
  for (const reservation of reservations) {
    summary[reservation.status] += 1
    summary.byResourceType[reservation.resourceType] += 1
    if (reservation.status === 'queued') {
      summary.queueDepthByResourceType[reservation.resourceType] += 1
    }
    if (reservation.status === 'admitted' && !isExpired(reservation, Date.now())) {
      activeProjects.add(reservation.projectId)
    }
  }
  summary.activeProjects = activeProjects.size
  return summary
}

export async function getSharedResourceArbitrationGraph(
  resourceType?: SharedResourceType,
): Promise<SharedResourceArbitrationGraph> {
  const reservations = await listSharedResourceReservations(resourceType)
  return { reservations, summary: summarizeSharedResourceReservationsList(reservations) }
}

function findActiveConflict(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  resourceType: SharedResourceType,
  resourceKey: string,
  now: number,
): SharedResourceReservationRow | null {
  const rows = tx
    .select()
    .from(schema.sharedResourceReservations)
    .where(
      and(
        eq(schema.sharedResourceReservations.resourceType, resourceType),
        eq(schema.sharedResourceReservations.resourceKey, resourceKey),
        eq(schema.sharedResourceReservations.status, 'admitted'),
      ),
    )
    .orderBy(asc(schema.sharedResourceReservations.createdAt))
    .all() as SharedResourceReservationRow[]
  return rows.find((row) => !isExpired(row, now)) ?? null
}

function promoteNextQueuedReservation(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  resourceType: SharedResourceType,
  resourceKey: string,
  now: number,
): SharedResourceReservationRow | null {
  const next = tx
    .select()
    .from(schema.sharedResourceReservations)
    .where(
      and(
        eq(schema.sharedResourceReservations.resourceType, resourceType),
        eq(schema.sharedResourceReservations.resourceKey, resourceKey),
        eq(schema.sharedResourceReservations.status, 'queued'),
      ),
    )
    .orderBy(asc(schema.sharedResourceReservations.queueOrder), asc(schema.sharedResourceReservations.createdAt))
    .get() as SharedResourceReservationRow | undefined
  if (!next) return null

  const leaseExpiresAt = now + 5 * 60_000
  tx
    .update(schema.sharedResourceReservations)
    .set({
      status: 'admitted',
      admittedAt: now,
      leaseExpiresAt,
      version: next.version + 1,
      updatedAt: now,
    })
    .where(eq(schema.sharedResourceReservations.id, next.id))
    .run()
  tx
    .insert(schema.sharedResourceArbitrationEvents)
    .values({
      id: newId('sre'),
      projectId: next.projectId,
      reservationId: next.id,
      scopeType: next.scopeType,
      scopeKey: next.scopeKey,
      resourceType: next.resourceType,
      resourceKey: next.resourceKey,
      eventType: 'admitted',
      ownerId: next.ownerId,
      budgetUnits: next.budgetUnits,
      leaseExpiresAt,
      reason: 'promoted from queue',
      details: { promoted: true },
      createdAt: now,
    })
    .run()
  return requireReservationRow(tx, next.id)
}

function requireReservationRow(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  id: string,
): SharedResourceReservationRow {
  const row = tx.select().from(schema.sharedResourceReservations).where(eq(schema.sharedResourceReservations.id, id)).get()
  if (!row) {
    notFound(`Shared resource reservation not found: ${id}`)
  }
  return row
}

function isExpired(row: SharedResourceReservationRow, now: number): boolean {
  return row.leaseExpiresAt !== null && row.leaseExpiresAt <= now
}

function normalizeCreateInput(input: CreateSharedResourceReservationInput) {
  return {
    projectId: normalizeRequired(input.projectId, 'projectId'),
    scopeType: normalizeScopeType(input.scopeType),
    scopeKey: normalizeRequired(input.scopeKey, 'scopeKey'),
    resourceType: normalizeResourceType(input.resourceType),
    resourceKey: normalizeRequired(input.resourceKey, 'resourceKey'),
    ownerId: normalizeRequired(input.ownerId, 'ownerId'),
    budgetUnits: normalizeBudgetUnits(input.budgetUnits),
    leaseMs: normalizeLeaseMs(input.leaseMs),
    reason: normalizeOptionalString(input.reason),
  }
}

function normalizeRenewInput(input: RenewSharedResourceReservationInput) {
  return {
    id: normalizeRequired(input.id, 'id'),
    leaseMs: normalizeLeaseMs(input.leaseMs),
    reason: normalizeOptionalString(input.reason),
  }
}

function normalizeReleaseInput(input: ReleaseSharedResourceReservationInput) {
  return {
    id: normalizeRequired(input.id, 'id'),
    reason: normalizeOptionalString(input.reason),
  }
}

function normalizeScopeType(value: SharedResourceScopeType): SharedResourceScopeType {
  if (!['project', 'conversation', 'workflow', 'task', 'agent'].includes(value)) {
    invalidInput('Invalid scopeType')
  }
  return value
}

function normalizeResourceType(value: SharedResourceType): SharedResourceType {
  if (!['worktree', 'db_migration', 'browser_session', 'cloud_resource', 'api_quota'].includes(value)) {
    invalidInput('Invalid resourceType')
  }
  return value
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

function normalizeBudgetUnits(value: number | undefined): number {
  const units = value ?? 1
  if (!Number.isInteger(units) || units <= 0 || units > 1000) {
    invalidInput('budgetUnits must be a positive integer up to 1000')
  }
  return units
}

function normalizeLeaseMs(value: number | undefined): number {
  const leaseMs = value ?? 5 * 60_000
  if (!Number.isInteger(leaseMs) || leaseMs <= 0 || leaseMs > 24 * 60 * 60 * 1000) {
    invalidInput('leaseMs must be a positive integer up to 24h')
  }
  return leaseMs
}
