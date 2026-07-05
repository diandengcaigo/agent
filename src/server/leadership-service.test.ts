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

import { getLeadershipSummary } from './leadership-service'
import { createDecisionLedgerEntry } from './decision-ledger-service'
import { createTeamCharter } from './team-charter-service'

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

describe('leadership-service', () => {
  it('blocks when the team charter is missing', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Leadership gate' })

    const summary = await getLeadershipSummary(project.id)
    expect(summary.status).toBe('BLOCKED')
    expect(summary.blockers).toContain('Team charter is missing')
    expect(summary.teamCharter).toBeNull()
  })

  it('summarizes the leadership gate when charter, decisions, and authority are ready', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Leadership ready' })
    await createTeamCharter(project.id, {
      teamName: 'Core',
      mission: 'Ship the slice',
      outcomeContract: 'Deliver a release path',
      ownerId: 'owner-1',
      authoritySummary: 'Owner controls scope and release sequencing',
      exitCriteria: ['Acceptance approved'],
      capabilityCoverage: [{ capability: 'planning', required: true, ownerAgentId: 'ag_pm' }],
    })
    await createDecisionLedgerEntry(project.id, {
      title: 'Release sequencing',
      category: 'release',
      authorityBoundary: 'Owner can sequence release within sprint scope',
      ownerId: 'owner-1',
      riskLevel: 'medium',
      rollbackPlan: 'Revert the release flag',
      evidence: ['Owner sign-off'],
      decisionStatus: 'APPROVED',
    })
    await createDecisionLedgerEntry(project.id, {
      title: 'Architecture exception',
      category: 'architecture',
      authorityBoundary: 'Lead can approve schema drift guardrails',
      ownerId: 'lead-1',
      riskLevel: 'high',
      rollbackPlan: 'Rollback schema changes',
      evidence: ['Architecture review', 'Rollback validated'],
      escalationTier: 3,
      decisionStatus: 'ESCALATED',
      decisionReason: 'Needs broader review',
    })

    const summary = await getLeadershipSummary(project.id)
    expect(summary.status).toBe('READY')
    expect(summary.reason).toBeNull()
    expect(summary.blockers).toEqual([])
    expect(summary.nextStep).toContain('launch-ready')
    expect(summary.decisionLedger.status).toBe('READY')
    expect(summary.authority.status).toBe('READY')
  })
})
