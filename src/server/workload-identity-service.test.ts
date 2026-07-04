import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'

import {
  issueWorkloadIdentityEnvelope,
  verifyWorkloadIdentityEnvelope,
  WorkloadIdentityServiceError,
} from './workload-identity-service'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

function testDb(): BetterSQLite3Database<typeof schema> {
  const db = (globalThis as TestGlobal).__testDb
  if (!db) throw new Error('test db is not initialized')
  return db
}

vi.mock('@/db/client', () => ({
  get db() {
    return testDb()
  },
  schema,
}))

function seedProject() {
  const now = Date.now()
  sqliteMem.prepare(
    'INSERT INTO projects (id, name, goal, status, owner_id, autonomy_level, spent_tokens, spent_cost_micros, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run('prj_wi_001', 'Workload Identity Project', 'Verify envelope flow', 'DRAFT', 'local-user', 1, 0, 0, 1, now, now)
}

beforeEach(() => {
  process.env.AGENTHUB_WORKLOAD_IDENTITY_SECRET = 'test-workload-secret'
  sqliteMem = new Database(':memory:')
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })
  seedProject()
})

afterEach(() => {
  sqliteMem.close()
  ;(globalThis as TestGlobal).__testDb = undefined
  delete process.env.AGENTHUB_WORKLOAD_IDENTITY_SECRET
})

describe('workload identity envelopes', () => {
  it('issues and consumes a signed envelope once', async () => {
    const issued = await issueWorkloadIdentityEnvelope({
      projectId: 'prj_wi_001',
      audience: 'project:prj_wi_001',
      subject: 'agent:ag_test',
      scope: ['project.read', 'project.write'],
      ttlMs: 5 * 60_000,
      issuer: 'agenthub',
    })

    expect(issued.envelope.algorithm).toBe('HS256')
    expect(issued.envelope.claims.projectId).toBe('prj_wi_001')
    expect(issued.record.consumedAt).toBeNull()

    const verified = await verifyWorkloadIdentityEnvelope({
      projectId: 'prj_wi_001',
      audience: 'project:prj_wi_001',
      envelope: issued.envelope,
    })

    expect(verified.id).toBe(issued.record.id)
    expect(verified.consumedAt).not.toBeNull()

    await expect(
      verifyWorkloadIdentityEnvelope({
        projectId: 'prj_wi_001',
        audience: 'project:prj_wi_001',
        envelope: issued.envelope,
      }),
    ).rejects.toMatchObject({
      code: 'WORKLOAD_IDENTITY_REPLAY',
    })
  })

  it('rejects audience and signature tampering', async () => {
    const issued = await issueWorkloadIdentityEnvelope({
      projectId: 'prj_wi_001',
      audience: 'project:prj_wi_001',
      subject: 'agent:ag_test',
      ttlMs: 5 * 60_000,
    })

    await expect(
      verifyWorkloadIdentityEnvelope({
        projectId: 'prj_wi_001',
        audience: 'project:other',
        envelope: issued.envelope,
      }),
    ).rejects.toBeInstanceOf(WorkloadIdentityServiceError)

    const tamperedEnvelope = {
      ...issued.envelope,
      signature: issued.envelope.signature.replace(/^./, issued.envelope.signature[0] === '0' ? '1' : '0'),
    }

    await expect(
      verifyWorkloadIdentityEnvelope({
        projectId: 'prj_wi_001',
        audience: 'project:prj_wi_001',
        envelope: tamperedEnvelope,
      }),
    ).rejects.toMatchObject({
      code: 'WORKLOAD_IDENTITY_INVALID_SIGNATURE',
    })
  })

  it('rejects expired envelopes before replay consumption', async () => {
    const issued = await issueWorkloadIdentityEnvelope({
      projectId: 'prj_wi_001',
      audience: 'project:prj_wi_001',
      subject: 'agent:ag_test',
      ttlMs: 1,
      now: 1_000,
    })

    await expect(
      verifyWorkloadIdentityEnvelope({
        projectId: 'prj_wi_001',
        audience: 'project:prj_wi_001',
        envelope: issued.envelope,
        now: 2_500,
      }),
    ).rejects.toMatchObject({
      code: 'WORKLOAD_IDENTITY_EXPIRED',
    })
  })
})
