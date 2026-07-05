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

import { getAuthoritySummary, summarizeAuthority } from './authority-service'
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

describe('authority-service', () => {
  it('summarizes authority boundaries from charter and decision ledger', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Authority summary' })
    const charter = await createTeamCharter(project.id, {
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

    const summary = await getAuthoritySummary(project.id)
    expect(summary.status).toBe('READY')
    expect(summary.teamCharter).toMatchObject({
      authoritySummary: charter.authoritySummary,
      ownerId: 'owner-1',
    })
    expect(summary.totalDecisions).toBe(2)
    expect(summary.highRiskDecisions).toBe(1)
    expect(summary.maxEscalationTier).toBe(3)
    expect(summary.authorityTiers).toEqual([
      expect.objectContaining({ tier: 1, owners: ['owner-1'] }),
      expect.objectContaining({ tier: 3, owners: ['lead-1'] }),
    ])
    expect(summary.domains).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ ownerId: 'lead-1', decisions: 1, maxEscalationTier: 3, tier: 3, escalationPath: ['owner', 'lead', 'exec'] }),
        expect.objectContaining({ ownerId: 'owner-1', decisions: 1, maxEscalationTier: 1, tier: 1, escalationPath: ['owner'] }),
      ]),
    )
  })

  it('blocks when no charter exists', () => {
    const summary = summarizeAuthority('prj_missing', null, 'BLOCKED', [])
    expect(summary.status).toBe('BLOCKED')
    expect(summary.reason).toBe('Team charter is missing')
  })

  it('blocks unresolved high-risk exceptions and surfaces escalation policy', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Escalation exceptions' })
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
      title: 'Unresolved high-risk change',
      category: 'risk',
      authorityBoundary: 'Lead requested exception without exec sign-off',
      ownerId: 'lead-1',
      riskLevel: 'high',
      rollbackPlan: 'Revert the change',
      evidence: ['Architecture review'],
      escalationTier: 2,
      decisionStatus: 'APPROVED',
      decisionReason: 'Pending exec approval',
    })

    const summary = await getAuthoritySummary(project.id)
    expect(summary.status).toBe('BLOCKED')
    expect(summary.exceptions).toEqual([
      expect.objectContaining({
        ownerId: 'lead-1',
        severity: 'critical',
        title: 'Unresolved high-risk change',
      }),
    ])
    expect(summary.policy).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ tier: 1, role: 'owner' }),
        expect.objectContaining({ tier: 3, role: 'exec' }),
      ]),
    )
  })
})
