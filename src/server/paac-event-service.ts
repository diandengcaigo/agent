import { asc, and, eq, gt } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectEventOutboxRow, ProjectEventRow } from '@/db/schema'
import { newProjectEventId, newProjectEventOutboxId } from '@/server/ids'

export interface AppendProjectEventInput {
  projectId: string
  taskId?: string | null
  type: string
  actorType: 'system' | 'user' | 'agent' | 'tool'
  actorId?: string | null
  idempotencyKey?: string | null
  payload: Record<string, unknown>
}

export async function listProjectEvents(projectId: string): Promise<ProjectEventRow[]> {
  return db.query.projectEvents.findMany({
    where: eq(schema.projectEvents.projectId, projectId),
    orderBy: [asc(schema.projectEvents.eventOrdinal)],
  })
}

export async function listProjectEventOutbox(
  projectId: string,
  limit = 100,
): Promise<ProjectEventOutboxRow[]> {
  const safeLimit = Number.isInteger(limit) && limit > 0 ? Math.min(limit, 500) : 100
  try {
    return await db.query.projectEventOutbox.findMany({
      where: eq(schema.projectEventOutbox.projectId, projectId),
      orderBy: [asc(schema.projectEventOutbox.eventOrdinal)],
      limit: safeLimit,
    })
  } catch (err) {
    if (isMissingOutboxTableError(err)) return []
    throw err
  }
}

export async function listProjectEventOutboxAfter(
  projectId: string,
  afterOrdinal: number,
  limit = 500,
): Promise<ProjectEventOutboxRow[]> {
  const safeAfter = Number.isInteger(afterOrdinal) && afterOrdinal >= 0 ? afterOrdinal : 0
  const safeLimit = Number.isInteger(limit) && limit > 0 ? Math.min(limit, 1000) : 500
  try {
    return await db.query.projectEventOutbox.findMany({
      where: and(
        eq(schema.projectEventOutbox.projectId, projectId),
        gt(schema.projectEventOutbox.eventOrdinal, safeAfter),
      ),
      orderBy: [asc(schema.projectEventOutbox.eventOrdinal)],
      limit: safeLimit,
    })
  } catch (err) {
    if (isMissingOutboxTableError(err)) return []
    throw err
  }
}

export async function listProjectEventsAfter(
  projectId: string,
  afterOrdinal: number,
  limit = 500,
): Promise<ProjectEventRow[]> {
  const safeAfter = Number.isInteger(afterOrdinal) && afterOrdinal >= 0 ? afterOrdinal : 0
  const safeLimit = Number.isInteger(limit) && limit > 0 ? Math.min(limit, 1000) : 500
  return db.query.projectEvents.findMany({
    where: and(eq(schema.projectEvents.projectId, projectId), gt(schema.projectEvents.eventOrdinal, safeAfter)),
    orderBy: [asc(schema.projectEvents.eventOrdinal)],
    limit: safeLimit,
  })
}

export async function appendProjectEvent(input: AppendProjectEventInput): Promise<ProjectEventRow> {
  const type = normalizeRequired(input.type, 'type')
  return db.transaction((tx) => {
    const existing = input.idempotencyKey
      ? tx
          .select()
          .from(schema.projectEvents)
          .where(
            and(
              eq(schema.projectEvents.projectId, input.projectId),
              eq(schema.projectEvents.idempotencyKey, input.idempotencyKey),
            ),
          )
          .get()
      : undefined
    if (existing) return existing

    const id = newProjectEventId()
    const outboxId = newProjectEventOutboxId()
    const now = Date.now()
    tx.insert(schema.projectEvents).values({
      id,
      projectId: input.projectId,
      taskId: input.taskId ?? null,
      type,
      actorType: input.actorType,
      actorId: input.actorId ?? null,
      idempotencyKey: input.idempotencyKey ?? null,
      payload: input.payload,
      createdAt: now,
    }).run()

    const inserted = tx.select().from(schema.projectEvents).where(eq(schema.projectEvents.id, id)).get()
    if (!inserted) throw new Error(`Project event not found after insert: ${id}`)

    try {
      tx.insert(schema.projectEventOutbox).values({
        id: outboxId,
        projectId: input.projectId,
        eventId: inserted.id,
        eventOrdinal: inserted.eventOrdinal,
        consumerKey: 'project_replay',
        status: 'pending',
        attempts: 0,
        availableAt: now,
        payload: {
          projectId: inserted.projectId,
          eventId: inserted.id,
          eventOrdinal: inserted.eventOrdinal,
          type: inserted.type,
          actorType: inserted.actorType,
          actorId: inserted.actorId,
          payload: inserted.payload,
        },
        lastError: null,
        createdAt: now,
        dispatchedAt: null,
        updatedAt: now,
      }).run()
    } catch (err) {
      if (!isMissingOutboxTableError(err)) throw err
    }

    return inserted
  })
}

function normalizeRequired(value: string, field: string): string {
  const trimmed = value.trim()
  if (!trimmed) throw new Error(`${field} is required`)
  return trimmed
}

function isMissingOutboxTableError(err: unknown): boolean {
  return err instanceof Error && /no such table: project_event_outbox/i.test(err.message)
}
