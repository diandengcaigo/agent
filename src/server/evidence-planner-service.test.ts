import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createGoalIntent } from '@/server/goal-ledger-service'
import { createProject, transitionProject } from '@/server/project-service'
import { recordEpistemicEntry } from '@/server/epistemic-ledger-service'
import { upsertDesiredWorldState } from '@/server/world-state-service'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { getEvidenceAcquisitionPlan } from './evidence-planner-service'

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

describe('evidence-planner-service', () => {
  it('prioritizes unknowns, drift, and low-confidence assumptions', async () => {
    const project = await createProject({ name: 'Planner', goal: 'Resolve uncertainty early' })

    await recordEpistemicEntry(project.id, {
      subjectType: 'project',
      subjectKey: 'provider',
      statement: 'We do not yet know the production provider',
      kind: 'unknown',
      confidence: 10,
      unknownReason: 'Provider selection has not been confirmed',
    })

    await recordEpistemicEntry(project.id, {
      subjectType: 'project',
      subjectKey: 'cost',
      statement: 'The rollout will stay below budget',
      kind: 'assumption',
      confidence: 45,
    })

    await upsertDesiredWorldState(project.id, {
      subjectType: 'project',
      subjectKey: 'release-readiness',
      desiredState: { health: 'green' },
    })

    await createGoalIntent(project.id, {
      title: 'Ship readiness',
      description: 'Ship the release once readiness is green',
      expectedProjectStatus: 'DRAFT',
    })

    await transitionProject(project.id, {
      expectedVersion: 1,
      status: 'PLANNING',
      reason: 'planning started',
    })

    const plan = await getEvidenceAcquisitionPlan(project.id)
    expect(plan.actions[0]?.kind).toBe('resolve_unknown')
    expect(plan.summary.plannerState).toBe('critical')
    expect(plan.summary.totalActions).toBeGreaterThanOrEqual(3)
    expect(plan.summary.expectedInformationGain).toBeGreaterThan(0.5)
  })
})
