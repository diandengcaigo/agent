import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createProject } from '@/server/project-service'
import { createProjectTask } from '@/server/paac-task-service'
import { createReview } from '@/server/review-result-service'
import { listProjectEvents } from '@/server/paac-event-service'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

vi.mock('@/server/audit-service', () => ({
  recordAuditEvent: vi.fn().mockResolvedValue(undefined),
}))

import { listProjectReviewQueue, resolveProjectReview } from './project-review-service'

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

describe('project-review-service', () => {
  it('projects review queue items with task and evidence fields', async () => {
    const project = await createProject({ name: 'WP3', goal: 'Review evidence' })
    const task = await createProjectTask({ projectId: project.id, title: 'Reviewable task' })
    const review = await createReview({
      projectId: project.id,
      taskId: task.id,
      runId: 'run_1',
      changedFiles: ['src/example.ts'],
      diffSummary: 'Updated task flow.',
      testResultArtifactId: 'artifact_test',
      riskNotes: 'Touches task status.',
    })
    expect(review).toBeTruthy()

    const queue = await listProjectReviewQueue(project.id)

    expect(queue).toHaveLength(1)
    expect(queue[0]).toMatchObject({
      id: review!.id,
      taskId: task.id,
      taskTitle: 'Reviewable task',
      status: 'pending',
      risk: 'medium',
      changedFiles: ['src/example.ts'],
      artifactIds: ['artifact_test'],
    })
    expect(queue[0]?.evidence.map((item) => `${item.kind}:${item.id}`)).toEqual([
      'artifact:artifact_test',
      'run:run_1',
    ])
  })

  it('resolves a review and appends task.review_resolved project event', async () => {
    const project = await createProject({ name: 'WP3', goal: 'Review resolve' })
    const task = await createProjectTask({ projectId: project.id, title: 'Resolve task' })
    const review = await createReview({
      projectId: project.id,
      taskId: task.id,
      testResultArtifactId: 'artifact_test',
    })
    expect(review).toBeTruthy()

    const resolved = await resolveProjectReview(project.id, review!.id, {
      decision: 'approved',
      reviewerId: 'operator',
      comments: 'Evidence is enough.',
    })

    expect(resolved.status).toBe('approved')
    const reviewEvents = (await listProjectEvents(project.id)).filter((event) => event.type === 'task.review_resolved')
    expect(reviewEvents).toHaveLength(1)
    expect(reviewEvents[0]).toMatchObject({
      taskId: task.id,
      actorType: 'user',
      actorId: 'operator',
    })
    expect(reviewEvents[0]?.payload).toMatchObject({
      taskId: task.id,
      type: 'task.review_resolved',
      patch: {
        review: {
          decision: 'approved',
          comments: 'Evidence is enough.',
          testResultArtifactIds: ['artifact_test'],
        },
      },
    })
  })
})
