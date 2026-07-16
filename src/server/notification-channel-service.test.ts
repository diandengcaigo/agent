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

import { createNotificationChannel, updateNotificationChannel } from './notification-channel-service'

function parseAuditMetadata(metadata: string | null): Record<string, unknown> {
  return metadata ? (JSON.parse(metadata) as Record<string, unknown>) : {}
}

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

describe('notification-channel-service', () => {
  it('creates a channel and records a sanitized audit event', async () => {
    const channel = await createNotificationChannel({
      name: 'Webhook',
      type: 'webhook',
      config: {
        url: 'https://hooks.example.com/notify',
        secret: 'super-secret',
      },
      enabled: true,
    })

    expect(channel.id).toMatch(/^nc_/)
    const auditRows = await (globalThis as TestGlobal).__testDb!.query.auditEvents.findMany()
    expect(auditRows).toHaveLength(1)
    const metadata = parseAuditMetadata(auditRows[0].metadata)
    expect(metadata.resourceType).toBe('notification-channel')
    expect(metadata.changeSummary).toEqual({
      name: 'Webhook',
      type: 'webhook',
      enabled: true,
      keys: ['secret', 'url'],
      sensitiveKeys: ['secret'],
    })
  })

  it('updates a channel without writing secret values into audit metadata', async () => {
    const channel = await createNotificationChannel({
      name: 'Webhook',
      type: 'webhook',
      config: {
        url: 'https://hooks.example.com/notify',
        secret: 'super-secret',
      },
      enabled: true,
    })

    await updateNotificationChannel(channel.id, {
      name: 'Webhook Updated',
      enabled: false,
    })

    const auditRows = await (globalThis as TestGlobal).__testDb!.query.auditEvents.findMany()
    expect(auditRows).toHaveLength(2)
    const updatedEvent = auditRows.find((row) => row.action === 'updated')
    expect(updatedEvent).toBeTruthy()
    expect(parseAuditMetadata(updatedEvent!.metadata).changeSummary).toEqual({
      name: { before: 'Webhook', after: 'Webhook Updated' },
      enabled: { before: true, after: false },
      configKeys: ['secret', 'url'],
      configSensitiveKeys: ['secret'],
    })
  })
})
