import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'

import { schema } from '@/db/client'
import { createInMemoryAgentHubDb } from '@/test/native-handoff-test-db'
import { seedNativeHandoffFixture } from '@/test/native-handoff-fixtures'

import {
  appendTaskEventInTransaction,
  claimQueuedDispatchTask,
  canTransitionDispatchTaskState,
  nextTaskSequence,
} from './task-event-service'

describe('task-event-service', () => {
  it('allows assigned to running and running to verifying', () => {
    expect(canTransitionDispatchTaskState('assigned', 'running')).toBe(true)
    expect(canTransitionDispatchTaskState('running', 'verifying')).toBe(true)
  })

  it('rejects completed back to running', () => {
    expect(canTransitionDispatchTaskState('completed', 'running')).toBe(false)
  })

  it('increments event sequence from the task last sequence', () => {
    expect(nextTaskSequence(0)).toBe(1)
    expect(nextTaskSequence(7)).toBe(8)
  })

  it('appends a task event and advances dispatch task sequence atomically', async () => {
    const { db, sqlite } = createInMemoryAgentHubDb()
    const fixture = seedNativeHandoffFixture(sqlite)

    const event = await db.transaction((tx) =>
      appendTaskEventInTransaction(tx, {
        dispatchTaskRowId: fixture.sourceDispatchTaskRowId,
        type: 'progress_reported',
        payload: { type: 'progress', summary: 'Halfway done' },
        actorType: 'agent',
        actorId: fixture.sourceAgentId,
      }),
    )

    expect(event.sequence).toBe(1)
    expect(event.eventOrdinal).toBe(1)
    expect(event.dispatchTaskRowId).toBe(fixture.sourceDispatchTaskRowId)

    const task = await db.query.dispatchTasks.findFirst({
      where: eq(schema.dispatchTasks.id, fixture.sourceDispatchTaskRowId),
    })
    expect(task).toMatchObject({ lastEventSequence: 1, stateVersion: 1 })
  })

  it('claims a queued dispatch task with one assigned event transactionally', async () => {
    const { db, sqlite } = createInMemoryAgentHubDb()
    const fixture = seedNativeHandoffFixture(sqlite)
    db
      .update(schema.dispatchTasks)
      .set({ currentState: 'queued' })
      .where(eq(schema.dispatchTasks.id, fixture.sourceDispatchTaskRowId))
      .run()

    const claimed = await claimQueuedDispatchTask(fixture.sourceDispatchTaskRowId, db)

    expect(claimed?.task.currentState).toBe('assigned')
    expect(claimed?.event.type).toBe('task_assigned')
    expect(claimed?.event.sequence).toBe(1)

    const secondClaim = await claimQueuedDispatchTask(fixture.sourceDispatchTaskRowId, db)
    expect(secondClaim).toBeNull()
  })
})
