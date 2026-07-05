import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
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

import { GET } from './route'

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

describe('long-horizon-ops route', () => {
  it('returns a stop summary', async () => {
    const response = await GET()
    expect(response.status).toBe(200)
    const body = (await response.json()) as {
      stopState: string
      readyToStop: boolean
      snapshot: { stopState: string; readyToStop: boolean }
    }
    expect(body.stopState).toBe('READY_TO_STOP')
    expect(body.readyToStop).toBe(true)
    expect(body.snapshot.stopState).toBe('READY_TO_STOP')
  })
})
