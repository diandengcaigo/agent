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

import { GET, POST } from './route'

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

describe('/api/paac/workers', () => {
  it('registers workers and reports registry summary', async () => {
    const response = await POST(
      new NextRequest('http://localhost/api/paac/workers', {
        method: 'POST',
        body: JSON.stringify({
          id: 'worker-a',
          name: 'Worker A',
          status: 'standby',
          capabilityTags: ['fs', 'bash'],
        }),
      }),
    )

    const body = (await response.json()) as {
      worker: { id: string; name: string; status: string }
      snapshot: { summary: { total: number; standby: number } }
    }

    expect(response.status).toBe(201)
    expect(body.worker.id).toBe('worker-a')
    expect(body.snapshot.summary.total).toBe(1)
    expect(body.snapshot.summary.standby).toBe(1)

    const summaryResponse = await GET(new NextRequest('http://localhost/api/paac/workers'))
    const summaryBody = (await summaryResponse.json()) as {
      summary: { total: number; workerIds: string[] }
    }

    expect(summaryResponse.status).toBe(200)
    expect(summaryBody.summary.total).toBe(1)
    expect(summaryBody.summary.workerIds).toEqual(['worker-a'])
  })
})
