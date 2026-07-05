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

import {
  createDecisionLedgerEntry,
  getDecisionLedgerReadiness,
  listDecisionLedgerEntries,
  updateDecisionLedgerEntry,
  summarizeDecisionLedger,
} from './decision-ledger-service'
import { listProjectEvents } from './paac-event-service'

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

describe('decision-ledger-service', () => {
  it('blocks when the ledger is empty and records append-only decisions', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Decision ledger' })

    await expect(getDecisionLedgerReadiness(project.id)).resolves.toMatchObject({
      status: 'BLOCKED',
      reason: 'Decision ledger is empty',
    })

    const entry = await createDecisionLedgerEntry(project.id, {
      title: 'Release scope approval',
      category: 'release',
      authorityBoundary: 'Owner can approve release sequencing within the sprint scope',
      ownerId: 'owner-1',
      riskLevel: 'medium',
      rollbackPlan: 'Revert the release flag and reopen the previous release candidate',
      evidence: ['Approval from project owner', 'QA sign-off'],
      escalationTier: 2,
      decisionStatus: 'APPROVED',
    })

    expect(entry.id).toMatch(/^dcl_/)
    expect(entry.authorityBoundary).toContain('Owner can approve')
    expect(await listDecisionLedgerEntries(project.id)).toEqual([expect.objectContaining({ id: entry.id })])

    const readiness = await getDecisionLedgerReadiness(project.id)
    expect(readiness).toMatchObject({
      status: 'READY',
      totalEntries: 1,
      highRiskEntries: 0,
      missingEvidenceEntries: 0,
    })

    const events = await listProjectEvents(project.id)
    expect(events.map((event) => event.type)).toEqual(['project.created', 'decision_ledger.recorded'])
  })

  it('requires evidence for high-risk decisions', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'High risk decision' })

    await expect(
      createDecisionLedgerEntry(project.id, {
        title: 'Security exception',
        category: 'risk',
        authorityBoundary: 'Security lead may approve with rollback plan',
        ownerId: 'owner-1',
        riskLevel: 'high',
        rollbackPlan: 'Revert the exception and notify the review group',
      }),
    ).rejects.toThrow('High-risk decisions require evidence')

    const summary = summarizeDecisionLedger([])
    expect(summary.status).toBe('BLOCKED')
  })

  it('updates decision status with optimistic versioning', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Decision update' })
    const entry = await createDecisionLedgerEntry(project.id, {
      title: 'Scope exception',
      category: 'scope',
      authorityBoundary: 'Product owner may approve the exception',
      ownerId: 'owner-1',
      riskLevel: 'medium',
      rollbackPlan: 'Revert the exception and reopen the backlog item',
      evidence: ['Owner sign-off'],
    })

    const updated = await updateDecisionLedgerEntry(entry.id, {
      expectedVersion: entry.version,
      decisionStatus: 'ESCALATED',
      decisionReason: 'Needs exec review',
    })

    expect(updated.decisionStatus).toBe('ESCALATED')
    expect(updated.decisionReason).toBe('Needs exec review')
    expect(updated.version).toBe(entry.version + 1)
  })

  it('rejects updates when the entry does not belong to the route project', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Decision ownership' })
    const otherProject = await createProject({ name: 'Other', goal: 'Isolation check' })
    const entry = await createDecisionLedgerEntry(project.id, {
      title: 'Scope exception',
      category: 'scope',
      authorityBoundary: 'Product owner may approve the exception',
      ownerId: 'owner-1',
      riskLevel: 'medium',
      rollbackPlan: 'Revert the exception and reopen the backlog item',
      evidence: ['Owner sign-off'],
    })

    await expect(
      updateDecisionLedgerEntry(
        entry.id,
        {
          expectedVersion: entry.version,
          decisionStatus: 'DELEGATED',
        },
        otherProject.id,
      ),
    ).rejects.toThrow('Decision ledger entry not found')
  })
})
