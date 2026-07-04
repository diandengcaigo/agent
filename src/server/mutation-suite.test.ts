import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import type { AgentRow } from '@/db/schema'
import * as schema from '@/db/schema'
import { summarizeAttentionBudget } from '@/components/attention-budget'

import { agentRegistry } from './adapters/registry'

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

describe('PAAC mutation suite', () => {
  beforeEach(() => {
    process.env.AGENTHUB_WORKLOAD_IDENTITY_SECRET = 'test-workload-secret'
    sqliteMem = new Database(':memory:')
    sqliteMem.pragma('foreign_keys = ON')
    bootstrapDatabase(sqliteMem)
    ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })
    seedProjects()
  })

  afterEach(() => {
    sqliteMem.close()
    ;(globalThis as TestGlobal).__testDb = undefined
    delete process.env.AGENTHUB_WORKLOAD_IDENTITY_SECRET
  })

  it('would fail if attention budget critical threshold drifted upward', () => {
    const snapshot = summarizeAttentionBudget({
      questions: 3,
      writes: 2,
      handoffs: 1,
      bashCommands: 1,
      mcpApprovals: 1,
    })

    expect(snapshot.level).toBe('critical')
    expect(snapshot.score).toBeGreaterThanOrEqual(7)
  })

  it('would fail if capability router ignored missing capabilities', () => {
    const decision = agentRegistry.routeAdapter(agentFixture(), {
      requiredCapabilities: ['database_design'],
    })

    expect(decision.selectedAdapter).toBe('mock')
    expect(decision.capabilityCoverage.missing).toEqual(['database_design'])
  })

  it('would fail if workload identity replay protection was removed', async () => {
    const { issueWorkloadIdentityEnvelope, verifyWorkloadIdentityEnvelope } = await import(
      './workload-identity-service'
    )

    const issued = await issueWorkloadIdentityEnvelope({
      projectId: 'prj_wi_001',
      audience: 'project:prj_wi_001',
      subject: 'agent:ag_test',
      ttlMs: 5 * 60_000,
    })

    await verifyWorkloadIdentityEnvelope({
      projectId: 'prj_wi_001',
      audience: 'project:prj_wi_001',
      envelope: issued.envelope,
    })

    await expect(
      verifyWorkloadIdentityEnvelope({
        projectId: 'prj_wi_001',
        audience: 'project:prj_wi_001',
        envelope: issued.envelope,
      }),
    ).rejects.toMatchObject({ code: 'WORKLOAD_IDENTITY_REPLAY' })
  })

  it('would fail if service binding compatibility checks were loosened', async () => {
    const { createServiceCatalogBinding, createServiceCatalogEntry, getServiceCatalogSummary } = await import(
      './service-catalog-service'
    )

    const entry = await createServiceCatalogEntry('prj_provider', {
      serviceName: 'mutation-api',
      owningTeam: 'Platform',
      contractVersion: '4.0.0',
      compatibilityWindow: '4.x',
      sloMs: 300,
      availabilityTargetBps: 9985,
      contractSummary: 'Mutation test service contract.',
    })

    await createServiceCatalogBinding('prj_provider', {
      providerServiceId: entry.id,
      consumerProjectId: 'prj_consumer',
      consumerTeam: 'Command Center',
      requiredVersion: '3.9.0',
      requiredCompatibilityWindow: '3.x',
      bindingStatus: 'requested',
    })

    const summary = await getServiceCatalogSummary('prj_provider')
    expect(summary.status).toBe('BLOCKED')
    expect(summary.blockedBindings).toBe(1)
  })
})

function agentFixture(): AgentRow {
  const now = Date.now()
  return {
    id: 'ag_router_test',
    name: 'Router Test',
    avatar: '🤖',
    description: 'Router test agent',
    capabilities: ['code_write'],
    systemPrompt: 'You are a router test agent',
    adapterName: 'custom',
    modelProvider: 'openai',
    modelId: 'gpt-4o-mini',
    apiKey: null,
    apiBaseUrl: null,
    toolNames: [],
    workspacePathAllowlist: [],
    isBuiltin: false,
    isOrchestrator: false,
    supportsVision: false,
    mcpServerIds: [],
    skillIds: [],
    createdAt: now,
  }
}

function seedProjects() {
  const now = Date.now()
  sqliteMem.prepare(
    'INSERT INTO projects (id, name, goal, status, owner_id, autonomy_level, spent_tokens, spent_cost_micros, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run('prj_wi_001', 'Workload Identity Project', 'Verify envelope flow', 'DRAFT', 'local-user', 1, 0, 0, 1, now, now)
  sqliteMem.prepare(
    'INSERT INTO projects (id, name, goal, status, owner_id, autonomy_level, spent_tokens, spent_cost_micros, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run('prj_provider', 'Provider Project', 'Provide services', 'DRAFT', 'local-user', 1, 0, 0, 1, now, now)
  sqliteMem.prepare(
    'INSERT INTO projects (id, name, goal, status, owner_id, autonomy_level, spent_tokens, spent_cost_micros, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run('prj_consumer', 'Consumer Project', 'Consume services', 'DRAFT', 'local-user', 1, 0, 0, 1, now, now)
}
