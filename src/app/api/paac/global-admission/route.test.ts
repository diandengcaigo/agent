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

import { GET, PATCH, POST } from './route'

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

describe('global admission route', () => {
  it('queues, dispatches, and releases admissions from the paac API', async () => {
    const projectA = await createProject({ name: 'Global admission A', goal: 'Share capacity fairly' })
    const projectB = await createProject({ name: 'Global admission B', goal: 'Share capacity fairly' })

    const first = await POST(
      new Request('http://localhost/api/paac/global-admission', {
        method: 'POST',
        body: JSON.stringify({
          action: 'request',
          projectId: projectA.id,
          scopeType: 'workflow',
          scopeKey: 'planner',
          requesterId: 'run-a1',
          priority: 'P1',
        }),
      }),
    )
    expect(first.status).toBe(201)

    await POST(
      new Request('http://localhost/api/paac/global-admission', {
        method: 'POST',
        body: JSON.stringify({
          action: 'request',
          projectId: projectB.id,
          scopeType: 'workflow',
          scopeKey: 'planner',
          requesterId: 'run-b1',
          priority: 'P1',
        }),
      }),
    )

    const dispatch = await PATCH(
      new Request('http://localhost/api/paac/global-admission', {
        method: 'PATCH',
        body: JSON.stringify({
          action: 'dispatch',
          limit: 2,
          leaseMs: 60_000,
        }),
      }),
    )
    const dispatchBody = (await dispatch.json()) as { granted: { id: string; projectId: string }[] }
    expect(dispatchBody.granted).toHaveLength(2)
    expect(new Set(dispatchBody.granted.map((request) => request.projectId))).toEqual(new Set([projectA.id, projectB.id]))

    const overview = await GET(new Request('http://localhost/api/paac/global-admission'))
    const overviewBody = (await overview.json()) as {
      summary: { admitted: number; queued: number; fairnessSkew: number }
      snapshot: { summary: { admitted: number; queued: number; fairnessSkew: number } }
    }
    expect(overviewBody.summary.admitted).toBe(2)
    expect(overviewBody.summary.queued).toBe(0)
    expect(overviewBody.summary.fairnessSkew).toBe(0)
    expect(overviewBody.snapshot.summary.admitted).toBe(2)

    const release = await PATCH(
      new Request('http://localhost/api/paac/global-admission', {
        method: 'PATCH',
        body: JSON.stringify({
          action: 'release',
          id: dispatchBody.granted[0]?.id ?? '',
        }),
      }),
    )
    const releaseBody = (await release.json()) as { request: { status: string } }
    expect(releaseBody.request.status).toBe('released')
  })
})
