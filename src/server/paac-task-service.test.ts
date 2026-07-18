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
  claimReadyProjectTask,
  completeProjectTask,
  createProjectTask,
  listProjectTasks,
} from './paac-task-service'
import { listProjectEvents } from './paac-event-service'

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

describe('paac-task-service', () => {
  it('creates ready tasks and dependency-blocked tasks in a project DAG', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Ship task domain' })
    const design = await createProjectTask({
      projectId: project.id,
      title: 'Design task domain',
      kind: 'analysis',
    })
    const implement = await createProjectTask({
      projectId: project.id,
      title: 'Implement task domain',
      dependsOnTaskIds: [design.id],
    })

    expect(design.id).toMatch(/^ptsk_/)
    expect(design.status).toBe('READY')
    expect(implement.status).toBe('WAITING_DEPENDENCY')

    const rows = await listProjectTasks(project.id)
    expect(rows.map((task) => task.id)).toEqual([design.id, implement.id])
  })

  it('claims only ready tasks with a lease and rejects a second active claim', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Lease tasks' })
    const task = await createProjectTask({ projectId: project.id, title: 'Runnable task' })

    const firstClaim = await claimReadyProjectTask({
      projectId: project.id,
      leaseOwner: 'worker-a',
      leaseMs: 60_000,
    })
    const secondClaim = await claimReadyProjectTask({
      projectId: project.id,
      leaseOwner: 'worker-b',
      leaseMs: 60_000,
    })

    expect(firstClaim?.id).toBe(task.id)
    expect(firstClaim?.status).toBe('RUNNING')
    expect(firstClaim?.leaseOwner).toBe('worker-a')
    expect(firstClaim?.leaseExpiresAt).toBeGreaterThan(Date.now())
    expect(secondClaim).toBeNull()

    const events = await listProjectEvents(project.id)
    expect(events.map((event) => event.type)).toEqual(['task.created', 'task.claimed'])
    expect(events[1]).toMatchObject({
      taskId: task.id,
      actorId: 'worker-a',
      idempotencyKey: `task.claimed:${task.id}:2`,
    })
  })

  it('completes a dependency and unlocks downstream tasks when all dependencies are done', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Unlock DAG' })
    const first = await createProjectTask({ projectId: project.id, title: 'First' })
    const second = await createProjectTask({ projectId: project.id, title: 'Second' })
    const downstream = await createProjectTask({
      projectId: project.id,
      title: 'Downstream',
      dependsOnTaskIds: [first.id, second.id],
    })

    await completeProjectTask(first.id, { expectedVersion: 1 })
    expect((await listProjectTasks(project.id)).find((task) => task.id === downstream.id)?.status)
      .toBe('WAITING_DEPENDENCY')

    await completeProjectTask(second.id, { expectedVersion: 1 })
    expect((await listProjectTasks(project.id)).find((task) => task.id === downstream.id)?.status)
      .toBe('READY')

    const events = await listProjectEvents(project.id)
    expect(events.filter((event) => event.type === 'task.completed').map((event) => event.taskId))
      .toEqual([first.id, second.id])
  })

  it('appends task.created project events for new tasks', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Event-backed tasks' })
    const task = await createProjectTask({ projectId: project.id, title: 'Event-backed task' })

    const events = await listProjectEvents(project.id)
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({
      projectId: project.id,
      taskId: task.id,
      type: 'task.created',
      actorType: 'system',
      idempotencyKey: `task.created:${task.id}`,
    })
    expect(events[0]?.payload).toMatchObject({
      taskId: task.id,
      type: 'task.created',
      patch: { status: 'READY', title: 'Event-backed task' },
    })
  })
})
