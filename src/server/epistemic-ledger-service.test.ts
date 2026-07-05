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
  calibrateEpistemicEntry,
  getEpistemicLedger,
  recordEpistemicEntry,
  summarizeEpistemicLedger,
} from './epistemic-ledger-service'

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

describe('epistemic-ledger-service', () => {
  it('tracks unknown registry entries and calibration bias', async () => {
    const project = await createProject({ name: 'Epistemic', goal: 'Track uncertainty clearly' })

    const unknown = await recordEpistemicEntry(project.id, {
      subjectType: 'project',
      subjectKey: 'provider-choice',
      statement: 'We still need to choose the production provider',
      kind: 'unknown',
      confidence: 20,
      evidence: ['docs/paac-control-evidence.md'],
      unknownReason: 'Provider smoke gating is still under evaluation',
    })

    const assumption = await recordEpistemicEntry(project.id, {
      subjectType: 'project',
      subjectKey: 'provider-choice',
      statement: 'DeepSeek remains the default provider for now',
      kind: 'assumption',
      confidence: 60,
      evidence: ['src/server/agent-draft-service.ts'],
    })

    expect(unknown.kind).toBe('unknown')
    expect(assumption.kind).toBe('assumption')

    let summary = await summarizeEpistemicLedger(project.id)
    expect(summary.unknownRegistryCount).toBe(1)
    expect(summary.epistemicHealth).toBe('red')

    const calibration = await calibrateEpistemicEntry(unknown.id, {
      outcome: 'confirmed',
      observedConfidence: 90,
      evidence: ['docs/validation/native-multi-agent-v1-release-summary.md'],
      notes: 'Provider smoke confirms the unknown is now resolved',
      expectedVersion: unknown.version,
    })

    expect(calibration.calibrationState).toBe('underconfident')

    summary = await summarizeEpistemicLedger(project.id)
    expect(summary.unknownRegistryCount).toBe(0)
    expect(summary.underconfident).toBe(1)
    expect(summary.epistemicHealth).toBe('amber')

    const ledger = await getEpistemicLedger(project.id)
    expect(ledger.entries).toHaveLength(2)
    expect(ledger.calibrationEvents).toHaveLength(1)
  })

  it('rejects calibration when the entry does not belong to the route project', async () => {
    const project = await createProject({ name: 'Epistemic', goal: 'Calibration ownership' })
    const otherProject = await createProject({ name: 'Other', goal: 'Isolation check' })

    const entry = await recordEpistemicEntry(project.id, {
      subjectType: 'project',
      subjectKey: 'provider-choice',
      statement: 'We still need to choose the production provider',
      kind: 'unknown',
      confidence: 20,
    })

    await expect(
      calibrateEpistemicEntry(
        entry.id,
        {
          outcome: 'confirmed',
          expectedVersion: entry.version,
        },
        otherProject.id,
      ),
    ).rejects.toThrow('Entry not found')
  })
})
