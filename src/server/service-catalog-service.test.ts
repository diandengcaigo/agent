import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'

import {
  createServiceCatalogBinding,
  createServiceCatalogEntry,
  getServiceCatalogSummary,
} from './service-catalog-service'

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

beforeEach(() => {
  sqliteMem = new Database(':memory:')
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })
  seedProjects()
})

afterEach(() => {
  sqliteMem.close()
  ;(globalThis as TestGlobal).__testDb = undefined
})

describe('service catalog', () => {
  it('creates service entries and approved bindings', async () => {
    const entry = await createServiceCatalogEntry('prj_provider', {
      serviceName: 'search-api',
      owningTeam: 'Platform Search',
      contractVersion: 'v1.2.0',
      compatibilityWindow: 'v1.x',
      sloMs: 250,
      availabilityTargetBps: 9990,
      contractSummary: 'Search service for project and conversation lookups.',
      consumerTeams: ['Project UX', 'Command Center'],
    })

    expect(entry.serviceName).toBe('search-api')
    expect(entry.consumerTeams).toEqual(['Project UX', 'Command Center'])

    const binding = await createServiceCatalogBinding('prj_provider', {
      providerServiceId: entry.id,
      consumerProjectId: 'prj_consumer',
      consumerTeam: 'Command Center',
      requiredVersion: 'v1.2.0',
      requiredCompatibilityWindow: 'v1.x',
      bindingStatus: 'approved',
      notes: 'Used by project dashboards.',
    })

    expect(binding.versionAligned).toBe(true)
    expect(binding.compatibilityAligned).toBe(true)

    const summary = await getServiceCatalogSummary('prj_provider')
    expect(summary.status).toBe('READY')
    expect(summary.totalServices).toBe(1)
    expect(summary.totalBindings).toBe(1)
  })

  it('flags mismatched bindings as blocked', async () => {
    const entry = await createServiceCatalogEntry('prj_provider', {
      serviceName: 'workflow-api',
      owningTeam: 'Workflow Platform',
      contractVersion: '2.0.0',
      compatibilityWindow: '2.x',
      sloMs: 500,
      availabilityTargetBps: 9950,
      contractSummary: 'Workflow orchestration contract.',
    })

    await createServiceCatalogBinding('prj_provider', {
      providerServiceId: entry.id,
      consumerProjectId: 'prj_consumer',
      consumerTeam: 'Ops',
      requiredVersion: '1.9.0',
      requiredCompatibilityWindow: '1.x',
      bindingStatus: 'requested',
    })

    const summary = await getServiceCatalogSummary('prj_provider')
    expect(summary.status).toBe('BLOCKED')
    expect(summary.blockedBindings).toBe(1)
    expect(summary.reason).toContain('not aligned')
  })

  it('rejects duplicate service names within a project', async () => {
    await createServiceCatalogEntry('prj_provider', {
      serviceName: 'billing-api',
      owningTeam: 'Billing',
      contractVersion: '1.0.0',
      compatibilityWindow: '1.x',
      sloMs: 200,
      availabilityTargetBps: 9995,
      contractSummary: 'Billing contract.',
    })

    await expect(
      createServiceCatalogEntry('prj_provider', {
        serviceName: 'billing-api',
        owningTeam: 'Billing',
        contractVersion: '1.0.1',
        compatibilityWindow: '1.x',
        sloMs: 200,
        availabilityTargetBps: 9995,
        contractSummary: 'Billing contract v2.',
      }),
    ).rejects.toMatchObject({ code: 'SERVICE_CATALOG_CONFLICT' })
  })
})

function seedProjects() {
  const now = Date.now()
  const sqlite = sqliteMem
  sqlite.prepare(
    'INSERT INTO projects (id, name, goal, status, owner_id, autonomy_level, spent_tokens, spent_cost_micros, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run('prj_provider', 'Provider Project', 'Provide services', 'DRAFT', 'local-user', 1, 0, 0, 1, now, now)
  sqlite.prepare(
    'INSERT INTO projects (id, name, goal, status, owner_id, autonomy_level, spent_tokens, spent_cost_micros, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run('prj_consumer', 'Consumer Project', 'Consume services', 'DRAFT', 'local-user', 1, 0, 0, 1, now, now)
}
