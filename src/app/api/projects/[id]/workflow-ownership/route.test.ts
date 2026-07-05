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

describe('workflow ownership route', () => {
  it('surfaces leader election, takeover, and release through the project API', async () => {
    const project = await createProject({ name: 'Ownership route', goal: 'Avoid split brain' })
    const ctx = { params: Promise.resolve({ id: project.id }) }

    const empty = await GET(new Request('http://localhost/api/projects/test/workflow-ownership'), ctx)
    const emptyBody = (await empty.json()) as {
      summary: { total: number; electionState: string }
      snapshot: { summary: { total: number; electionState: string } }
    }
    expect(emptyBody.summary.total).toBe(0)
    expect(emptyBody.summary.electionState).toBe('stable')
    expect(emptyBody.snapshot.summary.electionState).toBe('stable')

    const claimedResponse = await POST(
      new Request('http://localhost/api/projects/test/workflow-ownership', {
        method: 'POST',
        body: JSON.stringify({
          action: 'claim',
          scopeType: 'workflow',
          scopeKey: 'planner',
          ownerId: 'run-a',
          ownerKind: 'run',
          leaseMs: 60_000,
        }),
      }),
      ctx,
    )
    expect(claimedResponse.status).toBe(201)
    const claimedBody = (await claimedResponse.json()) as {
      ownership: { ownerId: string; epoch: number; fencingToken: number }
      graph: { summary: { leaders: number } }
      snapshot: { summary: { leaders: number } }
    }
    expect(claimedBody.ownership.ownerId).toBe('run-a')
    expect(claimedBody.graph.summary.leaders).toBe(1)
    expect(claimedBody.snapshot.summary.leaders).toBe(1)

    sqliteMem
      .prepare('UPDATE workflow_ownerships SET lease_expires_at = ? WHERE scope_type = ? AND scope_key = ?')
      .run(Date.now() - 1, 'workflow', 'planner')

    const takeoverResponse = await POST(
      new Request('http://localhost/api/projects/test/workflow-ownership', {
        method: 'POST',
        body: JSON.stringify({
          action: 'claim',
          scopeType: 'workflow',
          scopeKey: 'planner',
          ownerId: 'run-b',
          ownerKind: 'run',
          leaseMs: 60_000,
        }),
      }),
      ctx,
    )
    const takeoverBody = (await takeoverResponse.json()) as {
      ownership: { ownerId: string; epoch: number }
      graph: { summary: { takeoverCount: number; electionState: string } }
      snapshot: { summary: { takeoverCount: number; electionState: string } }
    }
    expect(takeoverBody.ownership.ownerId).toBe('run-b')
    expect(takeoverBody.graph.summary.takeoverCount).toBe(1)
    expect(takeoverBody.graph.summary.electionState).toBe('stable')
    expect(takeoverBody.snapshot.summary.takeoverCount).toBe(1)

    const releaseResponse = await PATCH(
      new Request('http://localhost/api/projects/test/workflow-ownership', {
        method: 'PATCH',
        body: JSON.stringify({
          scopeType: 'workflow',
          scopeKey: 'planner',
          ownerId: 'run-b',
          ownerKind: 'run',
          reason: 'handoff complete',
          expectedEpoch: takeoverBody.ownership.epoch,
        }),
      }),
      ctx,
    )
    const releaseBody = (await releaseResponse.json()) as {
      ownership: { leaderState: string }
      graph: { summary: { released: number } }
      snapshot: { summary: { released: number } }
    }
    expect(releaseBody.ownership.leaderState).toBe('released')
    expect(releaseBody.graph.summary.released).toBe(1)
    expect(releaseBody.snapshot.summary.released).toBe(1)
  })
})
