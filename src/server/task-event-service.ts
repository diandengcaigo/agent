import { and, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { newId } from '@/server/ids'
import type {
  DispatchTaskState,
  TaskEvent,
  TaskEventActorType,
  TaskEventPayloadMap,
} from '@/shared/types'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

const ALLOWED_TRANSITIONS: Record<DispatchTaskState, DispatchTaskState[]> = {
  queued: ['assigned', 'failed', 'cancelled'],
  assigned: ['running', 'waiting_dependency', 'waiting_input', 'waiting_approval', 'failed', 'cancelled'],
  running: ['waiting_dependency', 'waiting_input', 'waiting_approval', 'verifying', 'handed_off', 'failed', 'cancelled'],
  waiting_dependency: ['queued', 'assigned', 'failed', 'cancelled'],
  waiting_input: ['assigned', 'failed', 'cancelled'],
  waiting_approval: ['assigned', 'waiting_input', 'handed_off', 'failed', 'cancelled'],
  verifying: ['assigned', 'running', 'waiting_dependency', 'waiting_input', 'completed', 'failed', 'cancelled'],
  handed_off: [],
  completed: [],
  failed: [],
  cancelled: [],
}

export function canTransitionDispatchTaskState(
  from: DispatchTaskState,
  to: DispatchTaskState,
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to)
}

export function nextTaskSequence(lastEventSequence: number): number {
  return lastEventSequence + 1
}

export interface AppendTaskEventArgs<K extends keyof TaskEventPayloadMap = keyof TaskEventPayloadMap> {
  dispatchTaskRowId: string
  toState?: DispatchTaskState
  type: K
  payload: TaskEventPayloadMap[K]
  actorType: TaskEventActorType
  actorId?: string
  causationId?: string
  idempotencyKey?: string
}

export async function appendTaskEvent<K extends keyof TaskEventPayloadMap>(
  args: AppendTaskEventArgs<K>,
): Promise<TaskEvent> {
  return db.transaction((tx) => appendTaskEventInTransaction(tx, args))
}

export function appendTaskEventInTransaction<K extends keyof TaskEventPayloadMap>(
  tx: Transaction,
  args: AppendTaskEventArgs<K>,
): TaskEvent {
  const task = tx
    .select()
    .from(schema.dispatchTasks)
    .where(eq(schema.dispatchTasks.id, args.dispatchTaskRowId))
    .get()
  if (!task) throw new Error(`Dispatch task not found: ${args.dispatchTaskRowId}`)

  if (args.toState && !canTransitionDispatchTaskState(task.currentState, args.toState)) {
    throw new Error(`Invalid dispatch task transition: ${task.currentState} -> ${args.toState}`)
  }

  const sequence = nextTaskSequence(task.lastEventSequence)
  const now = Date.now()
  const eventWithoutOrdinal = {
    id: newId('tev'),
    conversationId: task.conversationId,
    dispatchTaskRowId: task.id,
    runId: task.childRunId ?? task.parentRunId,
    taskId: task.taskId,
    ...(task.agentId ? { agentId: task.agentId } : {}),
    sequence,
    schemaVersion: 1 as const,
    type: args.type,
    actorType: args.actorType,
    ...(args.actorId ? { actorId: args.actorId } : {}),
    correlationId: task.parentRunId,
    ...(args.causationId ? { causationId: args.causationId } : {}),
    ...(args.idempotencyKey ? { idempotencyKey: args.idempotencyKey } : {}),
    payload: args.payload,
    createdAt: now,
  }

  tx
    .insert(schema.taskEvents)
    .values({
      id: eventWithoutOrdinal.id,
      conversationId: eventWithoutOrdinal.conversationId,
      dispatchTaskRowId: eventWithoutOrdinal.dispatchTaskRowId,
      runId: eventWithoutOrdinal.runId,
      taskId: eventWithoutOrdinal.taskId,
      agentId: eventWithoutOrdinal.agentId,
      sequence,
      schemaVersion: 1,
      type: eventWithoutOrdinal.type,
      actorType: eventWithoutOrdinal.actorType,
      actorId: eventWithoutOrdinal.actorId,
      correlationId: eventWithoutOrdinal.correlationId,
      causationId: eventWithoutOrdinal.causationId,
      idempotencyKey: eventWithoutOrdinal.idempotencyKey,
      payload: eventWithoutOrdinal.payload,
      createdAt: now,
    })
    .run()
  const insertedEvent = tx
    .select()
    .from(schema.taskEvents)
    .where(eq(schema.taskEvents.id, eventWithoutOrdinal.id))
    .get()
  if (!insertedEvent) throw new Error('Task event insert returned no row')

  const updateResult = tx
    .update(schema.dispatchTasks)
    .set({
      ...(args.toState ? { currentState: args.toState } : {}),
      lastEventSequence: sequence,
      stateVersion: task.stateVersion + 1,
      updatedAt: now,
    })
    .where(
      and(
        eq(schema.dispatchTasks.id, task.id),
        eq(schema.dispatchTasks.stateVersion, task.stateVersion),
        eq(schema.dispatchTasks.lastEventSequence, task.lastEventSequence),
      ),
    )
    .run()
  if (updateResult.changes !== 1) throw new Error('Dispatch task CAS update failed')

  return { ...eventWithoutOrdinal, eventOrdinal: insertedEvent.eventOrdinal } as TaskEvent
}
