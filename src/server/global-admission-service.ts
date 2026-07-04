import { and, asc, desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { GlobalAdmissionRequestRow, ProjectRow } from '@/db/schema'
import { newId } from '@/server/ids'
import { appendProjectEventInTransaction } from './paac-event-service'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

export type GlobalAdmissionStatus = GlobalAdmissionRequestRow['status']
export type GlobalAdmissionPriority = GlobalAdmissionRequestRow['priority']
export type GlobalAdmissionScopeType = GlobalAdmissionRequestRow['scopeType']

export class GlobalAdmissionServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'GLOBAL_ADMISSION_NOT_FOUND'
      | 'GLOBAL_ADMISSION_PROJECT_NOT_FOUND'
      | 'GLOBAL_ADMISSION_INVALID_INPUT'
      | 'GLOBAL_ADMISSION_CONFLICT',
  ) {
    super(message)
    this.name = 'GlobalAdmissionServiceError'
  }
}

export interface CreateGlobalAdmissionRequestInput {
  projectId: string
  scopeType: GlobalAdmissionScopeType
  scopeKey: string
  requesterId: string
  resourceClass?: string
  priority?: GlobalAdmissionPriority
  requestedUnits?: number
  reason?: string | null
  leaseMs?: number
}

export interface ReleaseGlobalAdmissionRequestInput {
  id: string
  reason?: string | null
}

export interface DispatchGlobalAdmissionsInput {
  resourceClass?: string
  limit?: number
  leaseMs?: number
}

export interface GlobalAdmissionSummary {
  total: number
  queued: number
  admitted: number
  released: number
  denied: number
  activeProjects: number
  maxActivePerProject: number
  minActivePerProject: number
  fairnessSkew: number
  schedulerState: 'idle' | 'balanced' | 'skewed' | 'saturated'
}

export interface GlobalAdmissionGraph {
  projects: ProjectRow[]
  requests: GlobalAdmissionRequestRow[]
  summary: GlobalAdmissionSummary
}

export async function listGlobalAdmissionRequests(resourceClass = 'global'): Promise<GlobalAdmissionRequestRow[]> {
  return db.query.globalAdmissionRequests.findMany({
    where: eq(schema.globalAdmissionRequests.resourceClass, resourceClass),
    orderBy: [desc(schema.globalAdmissionRequests.createdAt)],
  })
}

export async function createGlobalAdmissionRequest(
  input: CreateGlobalAdmissionRequestInput,
): Promise<GlobalAdmissionRequestRow> {
  const normalized = normalizeCreateInput(input)
  const now = Date.now()

  return db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, normalized.projectId)).get()
    if (!project) {
      throw new GlobalAdmissionServiceError(
        `Project not found: ${normalized.projectId}`,
        'GLOBAL_ADMISSION_PROJECT_NOT_FOUND',
      )
    }

    const id = newId('gar')
    tx.insert(schema.globalAdmissionRequests)
      .values({
        id,
        projectId: normalized.projectId,
        scopeType: normalized.scopeType,
        scopeKey: normalized.scopeKey,
        resourceClass: normalized.resourceClass,
        priority: normalized.priority,
        requestedUnits: normalized.requestedUnits,
        status: 'queued',
        requesterId: normalized.requesterId,
        queueOrder: now,
        leaseExpiresAt: now + normalized.leaseMs,
        admittedAt: null,
        releasedAt: null,
        decisionReason: normalized.reason,
        version: 1,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    appendProjectEventInTransaction(tx, {
      projectId: normalized.projectId,
      type: 'global_admission.requested',
      actorType: 'system',
      payload: {
        scopeType: normalized.scopeType,
        scopeKey: normalized.scopeKey,
        resourceClass: normalized.resourceClass,
        priority: normalized.priority,
        requestedUnits: normalized.requestedUnits,
        requesterId: normalized.requesterId,
        leaseMs: normalized.leaseMs,
      },
      idempotencyKey: `global_admission.requested:${normalized.projectId}:${normalized.scopeType}:${normalized.scopeKey}:${normalized.requesterId}:${now}`,
    })

    return requireRequestRow(tx, id)
  })
}

export async function dispatchGlobalAdmissions(
  input: DispatchGlobalAdmissionsInput = {},
): Promise<GlobalAdmissionRequestRow[]> {
  const normalized = normalizeDispatchInput(input)
  const now = Date.now()

  return db.transaction((tx) => {
    const queued = tx
      .select()
      .from(schema.globalAdmissionRequests)
      .where(
        and(
          eq(schema.globalAdmissionRequests.resourceClass, normalized.resourceClass),
          eq(schema.globalAdmissionRequests.status, 'queued'),
        ),
      )
      .orderBy(
        asc(schema.globalAdmissionRequests.priority),
        asc(schema.globalAdmissionRequests.createdAt),
        asc(schema.globalAdmissionRequests.id),
      )
      .all() as GlobalAdmissionRequestRow[]

    const activeByProject = buildActiveByProject(
      tx
        .select()
        .from(schema.globalAdmissionRequests)
        .where(
          and(
            eq(schema.globalAdmissionRequests.resourceClass, normalized.resourceClass),
            eq(schema.globalAdmissionRequests.status, 'admitted'),
          ),
        )
        .all() as GlobalAdmissionRequestRow[],
      now,
    )

    const granted: GlobalAdmissionRequestRow[] = []
    const pending = [...queued]

    while (granted.length < normalized.limit && pending.length > 0) {
      pending.sort((a, b) =>
        compareRequests(a, b, activeByProject, now),
      )
      const next = pending.shift()
      if (!next) break

      const updated = admitRequest(tx, next, normalized.leaseMs, now)
      granted.push(updated)
      activeByProject.set(next.projectId, (activeByProject.get(next.projectId) ?? 0) + next.requestedUnits)

      appendProjectEventInTransaction(tx, {
        projectId: next.projectId,
        type: 'global_admission.admitted',
        actorType: 'system',
        payload: {
          requestId: next.id,
          resourceClass: next.resourceClass,
          priority: next.priority,
          requestedUnits: next.requestedUnits,
          queueOrder: next.queueOrder,
          leaseExpiresAt: updated.leaseExpiresAt,
        },
        idempotencyKey: `global_admission.admitted:${next.id}:${updated.version}`,
      })
    }

    return granted
  })
}

export async function releaseGlobalAdmissionRequest(input: ReleaseGlobalAdmissionRequestInput): Promise<GlobalAdmissionRequestRow> {
  const normalized = normalizeReleaseInput(input)
  const now = Date.now()

  return db.transaction((tx) => {
    const current = tx.select().from(schema.globalAdmissionRequests).where(eq(schema.globalAdmissionRequests.id, normalized.id)).get()
    if (!current) {
      throw new GlobalAdmissionServiceError('Global admission request not found', 'GLOBAL_ADMISSION_NOT_FOUND')
    }
    if (current.status !== 'admitted') {
      throw new GlobalAdmissionServiceError('Global admission request is not admitted', 'GLOBAL_ADMISSION_CONFLICT')
    }

    tx.update(schema.globalAdmissionRequests)
      .set({
        status: 'released',
        releasedAt: now,
        decisionReason: normalized.reason ?? current.decisionReason,
        version: current.version + 1,
        updatedAt: now,
      })
      .where(eq(schema.globalAdmissionRequests.id, current.id))
      .run()

    appendProjectEventInTransaction(tx, {
      projectId: current.projectId,
      type: 'global_admission.released',
      actorType: 'system',
      payload: {
        requestId: current.id,
        resourceClass: current.resourceClass,
        reason: normalized.reason,
      },
      idempotencyKey: `global_admission.released:${current.id}:${current.version}`,
    })

    return requireRequestRow(tx, current.id)
  })
}

export async function summarizeGlobalAdmissions(resourceClass = 'global'): Promise<GlobalAdmissionSummary> {
  const requests = await listGlobalAdmissionRequests(resourceClass)
  return summarizeGlobalAdmissionRequests(requests)
}

export function summarizeGlobalAdmissionRequests(requests: GlobalAdmissionRequestRow[]): GlobalAdmissionSummary {
  const now = Date.now()
  const summary: GlobalAdmissionSummary = {
    total: requests.length,
    queued: 0,
    admitted: 0,
    released: 0,
    denied: 0,
    activeProjects: 0,
    maxActivePerProject: 0,
    minActivePerProject: 0,
    fairnessSkew: 0,
    schedulerState: 'idle',
  }

  const activeByProject = new Map<string, number>()
  for (const request of requests) {
    summary[request.status] += 1
    if (request.status === 'admitted' && !isExpired(request, now)) {
      activeByProject.set(request.projectId, (activeByProject.get(request.projectId) ?? 0) + request.requestedUnits)
    }
  }

  const counts = [...activeByProject.values()]
  if (counts.length > 0) {
    summary.activeProjects = counts.length
    summary.maxActivePerProject = Math.max(...counts)
    summary.minActivePerProject = Math.min(...counts)
    summary.fairnessSkew = summary.maxActivePerProject - summary.minActivePerProject
    summary.schedulerState =
      summary.queued > 0
        ? summary.fairnessSkew > 1
          ? 'skewed'
          : 'balanced'
        : 'balanced'
  }

  if (summary.admitted > 0 && summary.queued > 0) {
    summary.schedulerState = summary.fairnessSkew > 1 ? 'skewed' : 'saturated'
  }

  return summary
}

export async function getGlobalAdmissionGraph(resourceClass = 'global'): Promise<GlobalAdmissionGraph> {
  const [projects, requests] = await Promise.all([
    db.query.projects.findMany({ orderBy: [asc(schema.projects.name)] }),
    listGlobalAdmissionRequests(resourceClass),
  ])
  return {
    projects,
    requests,
    summary: summarizeGlobalAdmissionRequests(requests),
  }
}

function compareRequests(
  a: GlobalAdmissionRequestRow,
  b: GlobalAdmissionRequestRow,
  activeByProject: Map<string, number>,
  now: number,
): number {
  const priorityDelta = priorityRank(a.priority) - priorityRank(b.priority)
  if (priorityDelta !== 0) return priorityDelta

  const projectLoadDelta = (activeByProject.get(a.projectId) ?? 0) - (activeByProject.get(b.projectId) ?? 0)
  if (projectLoadDelta !== 0) return projectLoadDelta

  const createdDelta = a.createdAt - b.createdAt
  if (createdDelta !== 0) return createdDelta

  return a.id.localeCompare(b.id)
}

function priorityRank(priority: GlobalAdmissionPriority): number {
  return { P0: 0, P1: 1, P2: 2, P3: 3 }[priority]
}

function admitRequest(tx: Transaction, request: GlobalAdmissionRequestRow, leaseMs: number, now: number) {
  const updated = {
    status: 'admitted' as const,
    admittedAt: now,
    releasedAt: null,
    leaseExpiresAt: now + leaseMs,
    version: request.version + 1,
    updatedAt: now,
  }
  tx.update(schema.globalAdmissionRequests)
    .set(updated)
    .where(eq(schema.globalAdmissionRequests.id, request.id))
    .run()
  return requireRequestRow(tx, request.id)
}

function buildActiveByProject(rows: GlobalAdmissionRequestRow[], now: number): Map<string, number> {
  const activeByProject = new Map<string, number>()
  for (const row of rows) {
    if (isExpired(row, now)) continue
    activeByProject.set(row.projectId, (activeByProject.get(row.projectId) ?? 0) + row.requestedUnits)
  }
  return activeByProject
}

function isExpired(row: GlobalAdmissionRequestRow, now: number): boolean {
  return row.leaseExpiresAt !== null && row.leaseExpiresAt <= now
}

function requireRequestRow(tx: Transaction, id: string): GlobalAdmissionRequestRow {
  const row = tx.select().from(schema.globalAdmissionRequests).where(eq(schema.globalAdmissionRequests.id, id)).get()
  if (!row) {
    throw new GlobalAdmissionServiceError(`Global admission request not found: ${id}`, 'GLOBAL_ADMISSION_NOT_FOUND')
  }
  return row
}

function normalizeCreateInput(input: CreateGlobalAdmissionRequestInput) {
  return {
    projectId: normalizeRequired(input.projectId, 'projectId'),
    scopeType: normalizeScopeType(input.scopeType),
    scopeKey: normalizeRequired(input.scopeKey, 'scopeKey'),
    requesterId: normalizeRequired(input.requesterId, 'requesterId'),
    resourceClass: normalizeOptionalString(input.resourceClass) ?? 'global',
    priority: input.priority ?? 'P2',
    requestedUnits: normalizeRequestedUnits(input.requestedUnits),
    reason: normalizeOptionalString(input.reason),
    leaseMs: normalizeLeaseMs(input.leaseMs),
  }
}

function normalizeReleaseInput(input: ReleaseGlobalAdmissionRequestInput) {
  return {
    id: normalizeRequired(input.id, 'id'),
    reason: normalizeOptionalString(input.reason),
  }
}

function normalizeDispatchInput(input: DispatchGlobalAdmissionsInput) {
  return {
    resourceClass: normalizeOptionalString(input.resourceClass) ?? 'global',
    limit: normalizeRequestedUnits(input.limit ?? 1),
    leaseMs: normalizeLeaseMs(input.leaseMs),
  }
}

function normalizeScopeType(value: GlobalAdmissionScopeType): GlobalAdmissionScopeType {
  if (!['project', 'conversation', 'workflow', 'task', 'agent'].includes(value)) {
    throw new GlobalAdmissionServiceError('Invalid scopeType', 'GLOBAL_ADMISSION_INVALID_INPUT')
  }
  return value
}

function normalizeRequired(value: string, field: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    throw new GlobalAdmissionServiceError(`${field} is required`, 'GLOBAL_ADMISSION_INVALID_INPUT')
  }
  return trimmed
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function normalizeRequestedUnits(value: number | undefined): number {
  const units = value ?? 1
  if (!Number.isInteger(units) || units <= 0 || units > 100) {
    throw new GlobalAdmissionServiceError('requestedUnits must be a positive integer up to 100', 'GLOBAL_ADMISSION_INVALID_INPUT')
  }
  return units
}

function normalizeLeaseMs(value: number | undefined): number {
  const leaseMs = value ?? 5 * 60_000
  if (!Number.isInteger(leaseMs) || leaseMs <= 0 || leaseMs > 24 * 60 * 60 * 1000) {
    throw new GlobalAdmissionServiceError('leaseMs must be a positive integer up to 24h', 'GLOBAL_ADMISSION_INVALID_INPUT')
  }
  return leaseMs
}
