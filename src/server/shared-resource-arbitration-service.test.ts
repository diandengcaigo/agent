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
  createSharedResourceReservation,
  getSharedResourceArbitrationGraph,
  listSharedResourceReservations,
  releaseSharedResourceReservation,
  renewSharedResourceReservation,
  summarizeSharedResourceReservations,
} from './shared-resource-arbitration-service'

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

describe('shared-resource-arbitration-service', () => {
  it('queues conflicting reservations and promotes the next queued reservation after release', async () => {
    const project = await createProject({ name: 'Shared resources', goal: 'Arbitrate resources' })

    const first = await createSharedResourceReservation({
      projectId: project.id,
      scopeType: 'workflow',
      scopeKey: 'workflow-a',
      resourceType: 'worktree',
      resourceKey: 'repo-main',
      ownerId: 'run-a',
      leaseMs: 60_000,
      reason: 'primary lease',
    })

    const second = await createSharedResourceReservation({
      projectId: project.id,
      scopeType: 'task',
      scopeKey: 'task-b',
      resourceType: 'worktree',
      resourceKey: 'repo-main',
      ownerId: 'run-b',
      leaseMs: 60_000,
      reason: 'queued behind active lease',
    })

    expect(first.status).toBe('admitted')
    expect(second.status).toBe('queued')

    const renewed = await renewSharedResourceReservation({
      id: first.id,
      leaseMs: 120_000,
      reason: 'extend lease',
    })
    expect(renewed.leaseExpiresAt).toBeGreaterThan(first.leaseExpiresAt ?? 0)

    const released = await releaseSharedResourceReservation({
      id: first.id,
      reason: 'handoff complete',
    })
    expect(released.id).toBe(second.id)
    expect(released.status).toBe('admitted')

    const reservations = await listSharedResourceReservations('worktree')
    expect(reservations.map((reservation) => reservation.status)).toEqual(['admitted', 'released'])

    const graph = await getSharedResourceArbitrationGraph('worktree')
    expect(graph.summary.total).toBe(2)
    expect(graph.summary.admitted).toBe(1)
    expect(graph.summary.released).toBe(1)
    expect(graph.summary.queueDepthByResourceType.worktree).toBe(0)

    const summary = await summarizeSharedResourceReservations('worktree')
    expect(summary.total).toBe(2)
    expect(summary.activeProjects).toBe(1)
  })
})
