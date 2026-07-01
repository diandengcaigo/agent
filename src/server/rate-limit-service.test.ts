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

import { consumeSharedRateLimit } from './rate-limit-service'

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

describe('shared rate limit service', () => {
  it('persists counts across repeated calls in the same window', () => {
    const first = consumeSharedRateLimit({
      bucket: 'api',
      clientKey: '127.0.0.1',
      windowMs: 60_000,
      limit: 2,
      now: 1_000,
    })
    const second = consumeSharedRateLimit({
      bucket: 'api',
      clientKey: '127.0.0.1',
      windowMs: 60_000,
      limit: 2,
      now: 1_500,
    })
    const third = consumeSharedRateLimit({
      bucket: 'api',
      clientKey: '127.0.0.1',
      windowMs: 60_000,
      limit: 2,
      now: 2_000,
    })

    expect(first.allowed).toBe(true)
    expect(first.count).toBe(1)
    expect(second.allowed).toBe(true)
    expect(second.count).toBe(2)
    expect(third.allowed).toBe(false)
    expect(third.count).toBe(3)

    const rows = sqliteMem.prepare('SELECT COUNT(*) AS total FROM api_rate_limits').get() as { total: number }
    expect(rows.total).toBe(1)
  })

  it('rolls over into a fresh window', () => {
    const first = consumeSharedRateLimit({
      bucket: 'api',
      clientKey: '127.0.0.1',
      windowMs: 60_000,
      limit: 2,
      now: 1_000,
    })
    const nextWindow = consumeSharedRateLimit({
      bucket: 'api',
      clientKey: '127.0.0.1',
      windowMs: 60_000,
      limit: 2,
      now: 61_000,
    })

    expect(first.allowed).toBe(true)
    expect(nextWindow.allowed).toBe(true)
    expect(nextWindow.count).toBe(1)
  })
})
