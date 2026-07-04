import { asc, and, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectEventRow } from '@/db/schema'
import { newProjectEventId } from '@/server/ids'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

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

export async function appendProjectEvent(input: AppendProjectEventInput): Promise<ProjectEventRow> {
  return db.transaction((tx) => appendProjectEventInTransaction(tx, input))
}

export function appendProjectEventInTransaction(
  tx: Transaction,
  input: AppendProjectEventInput,
): ProjectEventRow {
  const type = normalizeRequired(input.type, 'type')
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

  const inserted = tx
    .select()
    .from(schema.projectEvents)
    .where(eq(schema.projectEvents.id, id))
    .get()
  if (!inserted) throw new Error(`Project event not found after insert: ${id}`)
  return inserted
}

function normalizeRequired(value: string, field: string): string {
  const trimmed = value.trim()
  if (!trimmed) throw new Error(`${field} is required`)
  return trimmed
}
