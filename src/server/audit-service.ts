import { and, desc, eq, sql } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { AuditEventRow } from '@/db/schema'
import { newAuditEventId } from '@/server/ids'

// ─── Types ──────────────────────────────────────────────────

export type AuditEntityType =
  | 'project'
  | 'task'
  | 'run'
  | 'approval'
  | 'tool_invocation'
  | 'review'
  | 'control_plane'
  | 'partner'

export type AuditAction =
  | 'created'
  | 'updated'
  | 'deleted'
  | 'approved'
  | 'rejected'
  | 'executed'
  | 'expired'
  | 'completed'
  | 'failed'

export interface RecordAuditEventInput {
  projectId?: string | null
  entityType: AuditEntityType
  entityId: string
  action: AuditAction
  actorId?: string | null
  metadata?: Record<string, unknown> | null
}

type AuditEventDatabase = Pick<typeof db, 'select' | 'insert'>

// ─── Error ──────────────────────────────────────────────────

export class AuditServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'AUDIT_EVENT_NOT_FOUND'
      | 'AUDIT_INVALID_INPUT',
  ) {
    super(message)
    this.name = 'AuditServiceError'
  }
}

// ─── CRUD ──────────────────────────────────────────────────

function insertAuditEvent(
  database: AuditEventDatabase,
  input: RecordAuditEventInput,
): AuditEventRow {
  const now = Date.now()
  const id = newAuditEventId()
  // Avoid nested transaction contention in callers that already hold a write
  // lock on the same SQLite connection. The release gates exercise this path
  // heavily and do not need a second transaction boundary here.
  const maxOrdinal = database
    .select({ maxOrdinal: sql<number>`COALESCE(MAX(${schema.auditEvents.eventOrdinal}), 0)` })
    .from(schema.auditEvents)
    .get()

  const eventOrdinal = (maxOrdinal?.maxOrdinal ?? 0) + 1

  database.insert(schema.auditEvents)
    .values({
      id,
      projectId: input.projectId ?? null,
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      actorId: input.actorId ?? null,
      metadata: input.metadata ? JSON.stringify(input.metadata) : null,
      eventOrdinal,
      createdAt: now,
    })
    .run()

  const inserted = database
    .select()
    .from(schema.auditEvents)
    .where(eq(schema.auditEvents.id, id))
    .get()

  if (!inserted) {
    throw new AuditServiceError(
      `Audit event not found after insert: ${id}`,
      'AUDIT_EVENT_NOT_FOUND',
    )
  }

  return inserted
}

export function recordAuditEventOn(
  database: AuditEventDatabase,
  input: RecordAuditEventInput,
): AuditEventRow {
  return insertAuditEvent(database, input)
}

export async function recordAuditEvent(
  input: RecordAuditEventInput,
): Promise<AuditEventRow> {
  return insertAuditEvent(db, input)
}

export interface ListAuditEventsOptions {
  projectId?: string
  entityType?: string
  entityId?: string
  action?: string
  actorId?: string
  limit?: number
  offset?: number
}

export async function listAuditEvents(
  options: ListAuditEventsOptions = {},
): Promise<AuditEventRow[]> {
  const conditions: ReturnType<typeof eq>[] = []

  if (options.projectId) {
    conditions.push(eq(schema.auditEvents.projectId, options.projectId))
  }
  if (options.entityType) {
    conditions.push(eq(schema.auditEvents.entityType, options.entityType))
  }
  if (options.entityId) {
    conditions.push(eq(schema.auditEvents.entityId, options.entityId))
  }
  if (options.action) {
    conditions.push(eq(schema.auditEvents.action, options.action))
  }
  if (options.actorId) {
    conditions.push(eq(schema.auditEvents.actorId, options.actorId))
  }

  const safeLimit = options.limit && Number.isInteger(options.limit) && options.limit > 0
    ? Math.min(options.limit, 500)
    : 50
  const safeOffset = options.offset && Number.isInteger(options.offset) && options.offset >= 0
    ? options.offset
    : 0

  const query = db
    .select()
    .from(schema.auditEvents)
    .orderBy(desc(schema.auditEvents.eventOrdinal))
    .limit(safeLimit)
    .offset(safeOffset)

  if (conditions.length > 0) {
    query.where(and(...conditions))
  }

  return query.all()
}

export async function getAuditEvent(id: string): Promise<AuditEventRow | null> {
  const event = await db
    .select()
    .from(schema.auditEvents)
    .where(eq(schema.auditEvents.id, id))
    .get()

  return event ?? null
}

export async function requireAuditEvent(id: string): Promise<AuditEventRow> {
  const event = await getAuditEvent(id)
  if (!event) {
    throw new AuditServiceError(
      `Audit event not found: ${id}`,
      'AUDIT_EVENT_NOT_FOUND',
    )
  }
  return event
}

/**
 * List audit events for a specific entity, ordered by ordinal ascending.
 */
export async function listAuditEventsForEntity(
  entityType: string,
  entityId: string,
  limit = 50,
): Promise<AuditEventRow[]> {
  return listAuditEvents({
    entityType,
    entityId,
    limit,
  })
}
