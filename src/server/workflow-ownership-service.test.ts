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
  claimWorkflowOwnership,
  getWorkflowOwnershipGraph,
  releaseWorkflowOwnership,
  summarizeWorkflowOwnership,
} from './workflow-ownership-service'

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

describe('workflow-ownership-service', () => {
  it('claims, renews, takes over, and releases workflow ownership safely', async () => {
    const project = await createProject({ name: 'Ownership', goal: 'Prevent split brain' })

    const claimed = await claimWorkflowOwnership(project.id, {
      scopeType: 'workflow',
      scopeKey: 'release-orchestrator',
      ownerId: 'run-a',
      ownerKind: 'run',
      leaseMs: 60_000,
      reason: 'initial election',
    })

    expect(claimed.leaderState).toBe('leader')
    expect(claimed.epoch).toBe(1)

    const renewed = await claimWorkflowOwnership(project.id, {
      scopeType: 'workflow',
      scopeKey: 'release-orchestrator',
      ownerId: 'run-a',
      ownerKind: 'run',
      leaseMs: 120_000,
      reason: 'lease extension',
      expectedEpoch: claimed.epoch,
      expectedFencingToken: claimed.fencingToken,
    })

    expect(renewed.version).toBeGreaterThan(claimed.version)
    expect(renewed.epoch).toBe(1)
    expect(renewed.fencingToken).toBeGreaterThan(claimed.fencingToken)

    sqliteMem
      .prepare('UPDATE workflow_ownerships SET lease_expires_at = ? WHERE id = ?')
      .run(Date.now() - 1, renewed.id)

    const takenOver = await claimWorkflowOwnership(project.id, {
      scopeType: 'workflow',
      scopeKey: 'release-orchestrator',
      ownerId: 'run-b',
      ownerKind: 'run',
      leaseMs: 60_000,
      reason: 'lease expired takeover',
    })

    expect(takenOver.ownerId).toBe('run-b')
    expect(takenOver.epoch).toBe(2)

    const graph = await getWorkflowOwnershipGraph(project.id)
    expect(graph.summary.electionState).toBe('stable')
    expect(graph.summary.takeoverCount).toBe(1)

    const released = await releaseWorkflowOwnership(project.id, {
      scopeType: 'workflow',
      scopeKey: 'release-orchestrator',
      ownerId: 'run-b',
      ownerKind: 'run',
      reason: 'handoff complete',
      expectedEpoch: takenOver.epoch,
      expectedFencingToken: takenOver.fencingToken,
    })

    expect(released.leaderState).toBe('released')
    expect((await summarizeWorkflowOwnership(project.id)).released).toBe(1)
  })
})
