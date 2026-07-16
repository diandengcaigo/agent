import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

function testDb(): BetterSQLite3Database<typeof schema> {
  const db = (globalThis as TestGlobal).__testDb
  if (!db) throw new Error('test db is not initialized')
  return db
}

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { activateProfile, createProfile, listProfiles } from './profile-service'

function parseAuditMetadata(metadata: string | null): Record<string, unknown> {
  return metadata ? JSON.parse(metadata) as Record<string, unknown> : {}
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

describe('profile-service', () => {
  describe('listProfiles', () => {
    it('returns empty array when no profiles exist', async () => {
      const profiles = await listProfiles()
      expect(profiles).toEqual([])
    })

    it('returns all profiles ordered by createdAt desc', async () => {
      await createProfile({ name: 'Profile A', description: 'First', config: {}, isActive: false })
      await createProfile({ name: 'Profile B', description: 'Second', config: {}, isActive: false })

      const profiles = await listProfiles()
      expect(profiles.length).toBe(2)
      expect(profiles[0].name).toBe('Profile B')
      expect(profiles[1].name).toBe('Profile A')
    })
  })

  describe('createProfile', () => {
    it('creates a profile with all fields', async () => {
      const profile = await createProfile({
        name: 'Development',
        description: 'Dev setup with Claude',
        config: { defaultModel: 'claude-sonnet-4-20250514', theme: 'dark' },
        isActive: true,
      })

      expect(profile.id).toMatch(/^pf_/)
      expect(profile.name).toBe('Development')
      expect(profile.description).toBe('Dev setup with Claude')
      expect(profile.isActive).toBe(true)
      expect(profile.config).toEqual({ defaultModel: 'claude-sonnet-4-20250514', theme: 'dark' })
      expect(typeof profile.createdAt).toBe('number')

      const auditRows = await testDb().query.auditEvents.findMany()
      expect(auditRows).toHaveLength(1)
      expect(auditRows[0].entityType).toBe('control_plane')
      expect(auditRows[0].action).toBe('created')
      expect(auditRows[0].entityId).toBe(profile.id)
      expect(parseAuditMetadata(auditRows[0].metadata).resourceType).toBe('profile')
      expect(parseAuditMetadata(auditRows[0].metadata).changeSummary).toEqual({
        name: 'Development',
        descriptionLength: 'Dev setup with Claude'.length,
        isActive: true,
        configKeys: ['defaultModel', 'theme'],
      })
    })

    it('rejects duplicate profile names', async () => {
      await createProfile({ name: 'Default', description: '', config: {}, isActive: false })
      await expect(
        createProfile({ name: 'Default', description: '', config: {}, isActive: false }),
      ).rejects.toThrow()
    })

    it('deactivates existing active profiles when creating a new active one', async () => {
      const first = await createProfile({ name: 'Old Active', description: '', config: {}, isActive: true })
      const second = await createProfile({ name: 'New Active', description: '', config: {}, isActive: true })

      const profiles = await listProfiles()
      const oldProfile = profiles.find((p) => p.id === first.id)
      const newProfile = profiles.find((p) => p.id === second.id)

      expect(oldProfile?.isActive).toBe(false)
      expect(newProfile?.isActive).toBe(true)
    })

    it('creates profile with isActive false by default', async () => {
      const profile = await createProfile({ name: 'Inactive', description: '', config: {} })
      expect(profile.isActive).toBe(false)
    })
  })

  describe('activateProfile', () => {
    it('activates a profile and deactivates others', async () => {
      const p1 = await createProfile({ name: 'Profile 1', description: '', config: {}, isActive: true })
      const p2 = await createProfile({ name: 'Profile 2', description: '', config: {}, isActive: false })
      const p3 = await createProfile({ name: 'Profile 3', description: '', config: {}, isActive: false })

      const activated = await activateProfile(p2.id)
      expect(activated.isActive).toBe(true)

      const profiles = await listProfiles()
      expect(profiles.find((p) => p.id === p1.id)?.isActive).toBe(false)
      expect(profiles.find((p) => p.id === p2.id)?.isActive).toBe(true)
      expect(profiles.find((p) => p.id === p3.id)?.isActive).toBe(false)

      const auditRows = await testDb().query.auditEvents.findMany()
      const activationEvent = auditRows.find((row: (typeof auditRows)[number]) => row.action === 'updated' && row.entityId === p2.id)
      expect(activationEvent).toBeTruthy()
      expect(parseAuditMetadata(activationEvent!.metadata).changeSummary).toEqual({
        isActive: { before: false, after: true },
      })
    })

    it('keeps only the activated profile active', async () => {
      await createProfile({ name: 'A', description: '', config: {}, isActive: true })
      await createProfile({ name: 'B', description: '', config: {}, isActive: false })

      const activated = await activateProfile((await listProfiles())[1].id)
      expect(activated.isActive).toBe(true)

      const profiles = await listProfiles()
      const activeCount = profiles.filter((p) => p.isActive).length
      expect(activeCount).toBe(1)
    })
  })
})
