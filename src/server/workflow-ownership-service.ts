import { and, desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { AppError } from '@/server/app-error'
import type { ProjectRow, WorkflowOwnershipEventRow, WorkflowOwnershipRow } from '@/db/schema'
import { newId } from '@/server/ids'
import { appendProjectEventInTransaction } from './paac-event-service'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

export type WorkflowOwnershipScopeType = WorkflowOwnershipRow['scopeType']
export type WorkflowOwnershipOwnerKind = WorkflowOwnershipRow['ownerKind']
export type WorkflowOwnershipLeaderState = WorkflowOwnershipRow['leaderState']
export type WorkflowOwnershipEventType = WorkflowOwnershipEventRow['eventType']

export class WorkflowOwnershipServiceError extends AppError {
  constructor(
    message: string,
    code:
      | 'WORKFLOW_OWNERSHIP_NOT_FOUND'
      | 'WORKFLOW_OWNERSHIP_PROJECT_NOT_FOUND'
      | 'WORKFLOW_OWNERSHIP_CONFLICT'
      | 'WORKFLOW_OWNERSHIP_INVALID_INPUT',
    status: number,
  ) {
    super(message, code, status)
    this.name = 'WorkflowOwnershipServiceError'
  }
}

function notFound(message: string): never {
  throw new WorkflowOwnershipServiceError(message, 'WORKFLOW_OWNERSHIP_NOT_FOUND', 404)
}

function projectNotFound(message: string): never {
  throw new WorkflowOwnershipServiceError(message, 'WORKFLOW_OWNERSHIP_PROJECT_NOT_FOUND', 404)
}

function conflict(message: string): never {
  throw new WorkflowOwnershipServiceError(message, 'WORKFLOW_OWNERSHIP_CONFLICT', 409)
}

function invalidInput(message: string): never {
  throw new WorkflowOwnershipServiceError(message, 'WORKFLOW_OWNERSHIP_INVALID_INPUT', 400)
}

export interface ClaimWorkflowOwnershipInput {
  scopeType: WorkflowOwnershipScopeType
  scopeKey: string
  ownerId: string
  ownerKind: WorkflowOwnershipOwnerKind
  leaseMs?: number
  reason?: string | null
  forceTakeover?: boolean
  expectedEpoch?: number
  expectedFencingToken?: number
}

export interface ReleaseWorkflowOwnershipInput {
  scopeType: WorkflowOwnershipScopeType
  scopeKey: string
  ownerId: string
  ownerKind: WorkflowOwnershipOwnerKind
  reason?: string | null
  expectedEpoch?: number
  expectedFencingToken?: number
}

export interface WorkflowOwnershipSummary {
  total: number
  leaders: number
  contended: number
  released: number
  expired: number
  takeoverCount: number
  electionState: 'stable' | 'contended' | 'at_risk'
  riskScopes: string[]
}

export interface WorkflowOwnershipGraph {
  project: ProjectRow
  ownerships: WorkflowOwnershipRow[]
  events: WorkflowOwnershipEventRow[]
  summary: WorkflowOwnershipSummary
}

export async function listWorkflowOwnerships(projectId: string): Promise<WorkflowOwnershipRow[]> {
  return db.query.workflowOwnerships.findMany({
    where: eq(schema.workflowOwnerships.projectId, projectId),
    orderBy: [desc(schema.workflowOwnerships.updatedAt)],
  })
}

export async function listWorkflowOwnershipEvents(projectId: string): Promise<WorkflowOwnershipEventRow[]> {
  return db.query.workflowOwnershipEvents.findMany({
    where: eq(schema.workflowOwnershipEvents.projectId, projectId),
    orderBy: [desc(schema.workflowOwnershipEvents.createdAt)],
  })
}

export async function claimWorkflowOwnership(
  projectId: string,
  input: ClaimWorkflowOwnershipInput,
): Promise<WorkflowOwnershipRow> {
  const normalized = normalizeClaimInput(input)
  const now = Date.now()

  return db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, projectId)).get()
    if (!project) {
      projectNotFound(`Project not found: ${projectId}`)
    }

    const current = findOwnership(tx, projectId, normalized.scopeType, normalized.scopeKey)
    if (
      current &&
      input.expectedEpoch !== undefined &&
      input.expectedEpoch !== current.epoch
    ) {
      conflict('WORKFLOW_OWNERSHIP_CONFLICT')
    }
    if (
      current &&
      input.expectedFencingToken !== undefined &&
      input.expectedFencingToken !== current.fencingToken
    ) {
      conflict('WORKFLOW_OWNERSHIP_CONFLICT')
    }

    const expired = current ? isExpired(current, now) : false
    const activeOwnerBlocks = current && current.leaderState === 'leader' && !expired && current.ownerId !== normalized.ownerId
    if (activeOwnerBlocks && !normalized.forceTakeover) {
      conflict('Active leader already owns this scope')
    }

    const takeover = Boolean(current && (expired || current.ownerId !== normalized.ownerId || current.leaderState !== 'leader'))
    const nextEpoch = current ? (takeover ? current.epoch + 1 : current.epoch) : 1
    const nextFencingToken = current ? current.fencingToken + 1 : 1
    const leaseExpiresAt = now + normalized.leaseMs
    const row = current
      ? {
          id: current.id,
          projectId,
          scopeType: normalized.scopeType,
          scopeKey: normalized.scopeKey,
          ownerId: normalized.ownerId,
          ownerKind: normalized.ownerKind,
          leaderState: 'leader' as const,
          epoch: nextEpoch,
          fencingToken: nextFencingToken,
          leaseExpiresAt,
          heartbeatAt: now,
          lastClaimedAt: now,
          lastReleasedAt: current.lastReleasedAt,
          releaseReason: null,
          contentionReason: null,
          version: current.version + 1,
          createdAt: current.createdAt,
          updatedAt: now,
        }
      : {
          id: newId('wos'),
          projectId,
          scopeType: normalized.scopeType,
          scopeKey: normalized.scopeKey,
          ownerId: normalized.ownerId,
          ownerKind: normalized.ownerKind,
          leaderState: 'leader' as const,
          epoch: 1,
          fencingToken: 1,
          leaseExpiresAt,
          heartbeatAt: now,
          lastClaimedAt: now,
          lastReleasedAt: null,
          releaseReason: null,
          contentionReason: null,
          version: 1,
          createdAt: now,
          updatedAt: now,
        }

    if (current) {
      tx
        .update(schema.workflowOwnerships)
        .set({
          ownerId: row.ownerId,
          ownerKind: row.ownerKind,
          leaderState: row.leaderState,
          epoch: row.epoch,
          fencingToken: row.fencingToken,
          leaseExpiresAt: row.leaseExpiresAt,
          heartbeatAt: row.heartbeatAt,
          lastClaimedAt: row.lastClaimedAt,
          lastReleasedAt: row.lastReleasedAt,
          releaseReason: row.releaseReason,
          contentionReason: row.contentionReason,
          version: row.version,
          updatedAt: row.updatedAt,
        })
        .where(eq(schema.workflowOwnerships.id, current.id))
        .run()
    } else {
      tx.insert(schema.workflowOwnerships).values(row).run()
    }

    appendWorkflowOwnershipEventInTransaction(tx, {
      projectId,
      ownershipId: row.id,
      scopeType: row.scopeType,
      scopeKey: row.scopeKey,
      eventType: current && !takeover ? 'renewed' : 'claimed',
      ownerId: row.ownerId,
      ownerKind: row.ownerKind,
      epoch: row.epoch,
      fencingToken: row.fencingToken,
      leaseExpiresAt: row.leaseExpiresAt,
      reason: normalized.reason,
      details: {
        forceTakeover: normalized.forceTakeover,
        takeover,
        previousOwnerId: current?.ownerId ?? null,
        previousEpoch: current?.epoch ?? null,
      },
    })

    appendProjectEventInTransaction(tx, {
      projectId,
      type: current && !takeover ? 'workflow_ownership.renewed' : 'workflow_ownership.claimed',
      actorType: normalized.ownerKind === 'run' ? 'agent' : 'system',
      actorId: normalized.ownerId,
      payload: {
        scopeType: row.scopeType,
        scopeKey: row.scopeKey,
        ownerId: row.ownerId,
        ownerKind: row.ownerKind,
        epoch: row.epoch,
        fencingToken: row.fencingToken,
        leaseExpiresAt: row.leaseExpiresAt,
        takeover,
      },
      idempotencyKey: `workflow_ownership:${projectId}:${row.scopeType}:${row.scopeKey}:${row.epoch}:${row.fencingToken}`,
    })

    return requireOwnershipRow(tx, row.id)
  })
}

export async function releaseWorkflowOwnership(
  projectId: string,
  input: ReleaseWorkflowOwnershipInput,
): Promise<WorkflowOwnershipRow> {
  const normalized = normalizeReleaseInput(input)
  const now = Date.now()

  return db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, projectId)).get()
    if (!project) {
      projectNotFound(`Project not found: ${projectId}`)
    }

    const current = findOwnership(tx, projectId, normalized.scopeType, normalized.scopeKey)
    if (!current) {
      notFound('Ownership not found')
    }
    if (current.ownerId !== normalized.ownerId || current.ownerKind !== normalized.ownerKind) {
      conflict('Active leader already owns this scope')
    }
    if (
      input.expectedEpoch !== undefined &&
      input.expectedEpoch !== current.epoch
    ) {
      conflict('WORKFLOW_OWNERSHIP_CONFLICT')
    }
    if (
      input.expectedFencingToken !== undefined &&
      input.expectedFencingToken !== current.fencingToken
    ) {
      conflict('WORKFLOW_OWNERSHIP_CONFLICT')
    }

    tx
      .update(schema.workflowOwnerships)
      .set({
        leaderState: 'released',
        leaseExpiresAt: now,
        heartbeatAt: now,
        lastReleasedAt: now,
        releaseReason: normalized.reason,
        contentionReason: null,
        version: current.version + 1,
        updatedAt: now,
      })
      .where(eq(schema.workflowOwnerships.id, current.id))
      .run()

    appendWorkflowOwnershipEventInTransaction(tx, {
      projectId,
      ownershipId: current.id,
      scopeType: current.scopeType,
      scopeKey: current.scopeKey,
      eventType: 'released',
      ownerId: current.ownerId,
      ownerKind: current.ownerKind,
      epoch: current.epoch,
      fencingToken: current.fencingToken,
      leaseExpiresAt: now,
      reason: normalized.reason,
      details: {
        previousOwnerId: current.ownerId,
        previousEpoch: current.epoch,
      },
    })

    appendProjectEventInTransaction(tx, {
      projectId,
      type: 'workflow_ownership.released',
      actorType: normalized.ownerKind === 'run' ? 'agent' : 'system',
      actorId: normalized.ownerId,
      payload: {
        scopeType: current.scopeType,
        scopeKey: current.scopeKey,
        ownerId: current.ownerId,
        ownerKind: current.ownerKind,
        epoch: current.epoch,
        fencingToken: current.fencingToken,
        reason: normalized.reason,
      },
      idempotencyKey: `workflow_ownership.release:${projectId}:${current.scopeType}:${current.scopeKey}:${current.epoch}:${current.fencingToken}`,
    })

    return requireOwnershipRow(tx, current.id)
  })
}

export async function summarizeWorkflowOwnership(projectId: string): Promise<WorkflowOwnershipSummary> {
  const rows = await listWorkflowOwnerships(projectId)
  return summarizeWorkflowOwnershipRows(rows)
}

export function summarizeWorkflowOwnershipRows(rows: WorkflowOwnershipRow[]): WorkflowOwnershipSummary {
  const now = Date.now()
  const summary: WorkflowOwnershipSummary = {
    total: rows.length,
    leaders: 0,
    contended: 0,
    released: 0,
    expired: 0,
    takeoverCount: 0,
    electionState: 'stable',
    riskScopes: [],
  }

  for (const row of rows) {
    if (row.leaderState === 'leader') {
      summary.leaders += 1
      if (isExpired(row, now)) {
        summary.expired += 1
        summary.riskScopes.push(`${row.scopeType}:${row.scopeKey}`)
      }
      if (row.epoch > 1) {
        summary.takeoverCount += 1
      }
    } else if (row.leaderState === 'contended') {
      summary.contended += 1
      summary.riskScopes.push(`${row.scopeType}:${row.scopeKey}`)
    } else {
      summary.released += 1
    }
  }

  if (summary.contended > 0) {
    summary.electionState = 'contended'
  } else if (summary.expired > 0) {
    summary.electionState = 'at_risk'
  }

  return summary
}

export async function getWorkflowOwnershipGraph(projectId: string): Promise<WorkflowOwnershipGraph> {
  const [project, ownerships, events] = await Promise.all([
    requireProject(projectId),
    listWorkflowOwnerships(projectId),
    listWorkflowOwnershipEvents(projectId),
  ])
  return {
    project,
    ownerships,
    events,
    summary: summarizeWorkflowOwnershipRows(ownerships),
  }
}

function findOwnership(
  tx: Transaction,
  projectId: string,
  scopeType: WorkflowOwnershipScopeType,
  scopeKey: string,
): WorkflowOwnershipRow | undefined {
  return (
    tx
      .select()
      .from(schema.workflowOwnerships)
      .where(
        and(
          eq(schema.workflowOwnerships.projectId, projectId),
          eq(schema.workflowOwnerships.scopeType, scopeType),
          eq(schema.workflowOwnerships.scopeKey, scopeKey),
        ),
      )
      .get() ?? undefined
  )
}

function appendWorkflowOwnershipEventInTransaction(
  tx: Transaction,
  input: {
    projectId: string
    ownershipId?: string | null
    scopeType: WorkflowOwnershipScopeType
    scopeKey: string
    eventType: WorkflowOwnershipEventType
    ownerId: string
    ownerKind: WorkflowOwnershipOwnerKind
    epoch: number
    fencingToken: number
    leaseExpiresAt?: number | null
    reason?: string | null
    details: Record<string, unknown>
  },
): WorkflowOwnershipEventRow {
  const now = Date.now()
  const id = newId('woe')
  tx
    .insert(schema.workflowOwnershipEvents)
    .values({
      id,
      projectId: input.projectId,
      ownershipId: input.ownershipId ?? null,
      scopeType: input.scopeType,
      scopeKey: input.scopeKey,
      eventType: input.eventType,
      ownerId: input.ownerId,
      ownerKind: input.ownerKind,
      epoch: input.epoch,
      fencingToken: input.fencingToken,
      leaseExpiresAt: input.leaseExpiresAt ?? null,
      reason: normalizeOptionalString(input.reason),
      details: input.details,
      version: 1,
      createdAt: now,
    })
    .run()
  return requireWorkflowOwnershipEvent(tx, id)
}

function requireWorkflowOwnershipEvent(tx: Transaction, id: string): WorkflowOwnershipEventRow {
  const row = tx.select().from(schema.workflowOwnershipEvents).where(eq(schema.workflowOwnershipEvents.id, id)).get()
  if (!row) {
    notFound(`Workflow ownership event not found: ${id}`)
  }
  return row
}

function requireOwnershipRow(tx: Transaction, id: string): WorkflowOwnershipRow {
  const row = tx.select().from(schema.workflowOwnerships).where(eq(schema.workflowOwnerships.id, id)).get()
  if (!row) {
    notFound(`Workflow ownership not found: ${id}`)
  }
  return row
}

function isExpired(row: WorkflowOwnershipRow, now: number): boolean {
  return row.leaseExpiresAt !== null && row.leaseExpiresAt <= now
}

function normalizeClaimInput(input: ClaimWorkflowOwnershipInput) {
  return {
    scopeType: normalizeScopeType(input.scopeType),
    scopeKey: normalizeRequired(input.scopeKey, 'scopeKey'),
    ownerId: normalizeRequired(input.ownerId, 'ownerId'),
    ownerKind: normalizeOwnerKind(input.ownerKind),
    leaseMs: normalizeLeaseMs(input.leaseMs),
    reason: normalizeOptionalString(input.reason),
    forceTakeover: Boolean(input.forceTakeover),
  }
}

function normalizeReleaseInput(input: ReleaseWorkflowOwnershipInput) {
  return {
    scopeType: normalizeScopeType(input.scopeType),
    scopeKey: normalizeRequired(input.scopeKey, 'scopeKey'),
    ownerId: normalizeRequired(input.ownerId, 'ownerId'),
    ownerKind: normalizeOwnerKind(input.ownerKind),
    reason: normalizeOptionalString(input.reason),
  }
}

function normalizeScopeType(value: WorkflowOwnershipScopeType): WorkflowOwnershipScopeType {
  if (!['project', 'conversation', 'workflow'].includes(value)) {
    invalidInput('Invalid scopeType')
  }
  return value
}

function normalizeOwnerKind(value: WorkflowOwnershipOwnerKind): WorkflowOwnershipOwnerKind {
  if (!['workflow', 'run', 'agent', 'system'].includes(value)) {
    invalidInput('Invalid ownerKind')
  }
  return value
}

function normalizeRequired(value: string, field: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    invalidInput(`${field} is required`)
  }
  return trimmed
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function normalizeLeaseMs(value: number | undefined): number {
  if (value === undefined) return 5 * 60_000
  if (!Number.isInteger(value) || value <= 0 || value > 24 * 60 * 60 * 1000) {
    invalidInput('leaseMs must be a positive integer up to 24h')
  }
  return value
}

async function requireProject(projectId: string): Promise<ProjectRow> {
  const project = await db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) })
  if (!project) {
    projectNotFound(`Project not found: ${projectId}`)
  }
  return project
}
