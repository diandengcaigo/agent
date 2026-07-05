import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'

let sqliteMem: Database.Database

type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { POST } from './route'

beforeEach(() => {
  sqliteMem = new Database(':memory:')
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })
  sqliteMem
    .prepare(
      `INSERT INTO worker_nodes (
        id, name, status, capability_tags, lease_owner, heartbeat_at, notes, created_at, updated_at
      ) VALUES (?, ?, 'standby', '[]', NULL, ?, NULL, ?, ?)`,
    )
    .run('worker-a', 'Worker A', Date.now() - 5 * 60_000, Date.now() - 5 * 60_000, Date.now() - 5 * 60_000)
})

afterEach(() => {
  sqliteMem.close()
  ;(globalThis as TestGlobal).__testDb = undefined
})

describe('/api/paac/workers/[id]/heartbeat', () => {
  it('updates worker heartbeat and status', async () => {
    const response = await POST(
      new NextRequest('http://localhost/api/paac/workers/worker-a/heartbeat', {
        method: 'POST',
        body: JSON.stringify({ status: 'online', capabilityTags: ['fs', 'bash'] }),
      }),
      { params: Promise.resolve({ id: 'worker-a' }) },
    )

    const body = (await response.json()) as {
      worker: { id: string; status: string; capabilityTags: string[] }
    }

    expect(response.status).toBe(200)
    expect(body.worker.id).toBe('worker-a')
    expect(body.worker.status).toBe('online')
    expect(body.worker.capabilityTags).toEqual(['fs', 'bash'])
  })
})
