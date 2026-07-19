import Database from 'better-sqlite3'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createProjectTask } from '@/server/paac-task-service'
import { createProject } from '@/server/project-service'
import { registerWorker } from '@/server/worker-registry-service'
import { RunnerSchedulerSnapshotSchema } from '@/shared/roadmap-domain-contracts'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { getRunnerSchedulerSnapshot } from './runner-scheduler-service'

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

describe('runner-scheduler-service', () => {
  it('projects queued tasks with scored runner candidates', async () => {
    const project = await createProject({ name: 'Runner scheduling', goal: 'Assign ready tasks to local runners' })
    await registerWorker({
      name: 'runner-dev',
      kind: 'local',
      capabilities: ['developer', 'implementation', 'test'],
      cpuPercent: 22,
      memoryUsedMb: 256,
      memoryTotalMb: 1024,
    })
    const privateWorker = await registerWorker({
      name: 'runner-private',
      kind: 'local',
      capabilities: ['developer'],
      cpuPercent: 10,
      memoryUsedMb: 128,
      memoryTotalMb: 1024,
    })
    await (globalThis as TestGlobal).__testDb!
      .update(schema.workerNodes)
      .set({ status: 'private' })
      .where(eq(schema.workerNodes.id, privateWorker!.id))
      .run()

    const task = await createProjectTask({
      projectId: project.id,
      title: 'Implement scheduler projection',
      kind: 'implementation',
    })
    await (globalThis as TestGlobal).__testDb!
      .update(schema.projectTasks)
      .set({ role: 'developer', acceptanceCriteria: JSON.stringify(['test scheduler scoring']) })
      .where(eq(schema.projectTasks.id, task.id))
      .run()

    const snapshot = RunnerSchedulerSnapshotSchema.parse(await getRunnerSchedulerSnapshot())

    expect(snapshot.summary.workers).toBe(2)
    expect(snapshot.queue[0]).toMatchObject({
      taskId: task.id,
      schedulingState: 'ready',
      recommendedWorkerId: expect.any(String),
    })
    expect(snapshot.queue[0].candidates[0]).toMatchObject({
      workerName: 'runner-dev',
      fit: 'strong',
    })
    expect(snapshot.queue[0].candidates.some((candidate) => candidate.fit === 'blocked')).toBe(true)
  })
})
