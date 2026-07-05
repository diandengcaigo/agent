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

import { GET, PATCH, POST } from './route'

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

describe('epistemic-ledger route', () => {
  it('records unknowns and calibrates them through the project API', async () => {
    const project = await createProject({ name: 'Epistemic route', goal: 'Track uncertainty clearly' })
    const ctx = { params: Promise.resolve({ id: project.id }) }

    const entryResponse = await POST(
      new Request('http://localhost/api/projects/test/epistemic-ledger', {
        method: 'POST',
        body: JSON.stringify({
          subjectType: 'project',
          subjectKey: 'provider-choice',
          statement: 'The default provider is still uncertain',
          kind: 'unknown',
          confidence: 30,
        }),
      }),
      ctx,
    )
    expect(entryResponse.status).toBe(201)
    const entryBody = (await entryResponse.json()) as {
      entry: { id: string; kind: string; version: number }
      ledger: { summary: { unknownRegistryCount: number; epistemicHealth: string } }
      snapshot: { summary: { unknownRegistryCount: number; epistemicHealth: string } }
    }
    expect(entryBody.entry.kind).toBe('unknown')
    expect(entryBody.ledger.summary.unknownRegistryCount).toBe(1)
    expect(entryBody.snapshot.summary.unknownRegistryCount).toBe(1)

    const calibrationResponse = await PATCH(
      new Request('http://localhost/api/projects/test/epistemic-ledger', {
        method: 'PATCH',
        body: JSON.stringify({
          entryId: entryBody.entry.id,
          outcome: 'disconfirmed',
          observedConfidence: 0,
          expectedVersion: entryBody.entry.version,
        }),
      }),
      ctx,
    )
    const calibrationBody = (await calibrationResponse.json()) as {
      calibration: { calibrationState: string }
      ledger: { summary: { unknownRegistryCount: number; overconfident: number } }
      snapshot: { summary: { unknownRegistryCount: number; overconfident: number } }
    }
    expect(calibrationBody.calibration.calibrationState).toBe('overconfident')
    expect(calibrationBody.ledger.summary.unknownRegistryCount).toBe(0)
    expect(calibrationBody.snapshot.summary.unknownRegistryCount).toBe(0)

    const overview = await GET(new Request('http://localhost/api/projects/test/epistemic-ledger'), ctx)
    const overviewBody = (await overview.json()) as {
      summary: { calibrated: number }
      snapshot: { summary: { calibrated: number } }
    }
    expect(overviewBody.summary.calibrated).toBe(0)
    expect(overviewBody.snapshot.summary.calibrated).toBe(0)
  })
})
