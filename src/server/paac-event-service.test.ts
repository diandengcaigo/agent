import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createProject } from '@/server/project-service'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import {
  appendProjectEvent,
  listProjectEventOutbox,
  listProjectEvents,
  listProjectEventsAfter,
} from './paac-event-service'

beforeEach(() => {
  sqliteMem = new Database(':memory:')
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })
})

afterEach(() => {
  sqliteMem.close()
  ;(globalThis as TestGlobal).__testDb = undefined
})

describe('paac-event-service', () => {
  it('appends project events and lists them in ordinal order', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Audit events' })

    const first = await appendProjectEvent({
      projectId: project.id,
      type: 'project.created',
      actorType: 'system',
      payload: { name: 'PAAC' },
    })
    const second = await appendProjectEvent({
      projectId: project.id,
      type: 'project.planned',
      actorType: 'agent',
      actorId: 'ag_pm',
      payload: { tasks: 2 },
    })

    expect(first.id).toMatch(/^pevt_/)
    expect(second.eventOrdinal).toBeGreaterThan(first.eventOrdinal)
    const events = await listProjectEvents(project.id)
    expect(events).toHaveLength(3)
    expect(events[1]?.id).toBe(first.id)
    expect(events[2]?.id).toBe(second.id)
  })

  it('returns the existing event for a repeated idempotency key', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Idempotent events' })

    const first = await appendProjectEvent({
      projectId: project.id,
      type: 'task.completed',
      actorType: 'system',
      idempotencyKey: 'complete:ptsk_1',
      payload: { taskId: 'ptsk_1' },
    })
    const repeated = await appendProjectEvent({
      projectId: project.id,
      type: 'task.completed',
      actorType: 'system',
      idempotencyKey: 'complete:ptsk_1',
      payload: { ignored: true },
    })

    expect(repeated.id).toBe(first.id)
    expect(await listProjectEvents(project.id)).toHaveLength(2)
  })
})
