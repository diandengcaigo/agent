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

import { assessProjectReadiness, getProjectReadiness } from './readiness-service'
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

describe('readiness-service', () => {
  it('throws when the project does not exist', async () => {
    await expect(getProjectReadiness('prj_missing')).rejects.toThrow('Project not found')
  })

  it('projects a blocked readiness matrix when team charter is missing', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Readiness missing charter' })
    const readiness = await getProjectReadiness(project.id)

    expect(readiness.status).toBe('BLOCKED')
    expect(readiness.reason).toBe('Team charter is missing')
    expect(readiness.capabilityCoverage).toEqual([])
    expect(readiness.coverageSummary).toEqual({
      required: 0,
      satisfied: 0,
      optional: 0,
      unassigned: 0,
    })
    expect(readiness.blockers).toEqual(['Team charter is missing'])
  })

  it('projects capability coverage and readiness from the charter', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Readiness matrix' })
    const charter = await createTeamCharter(project.id, {
      teamName: 'Core',
      mission: 'Ship the next slice',
      outcomeContract: 'Deliver the release path',
      ownerId: 'owner-1',
      authoritySummary: 'Can approve scope',
      exitCriteria: ['Acceptance approved'],
      capabilityCoverage: [
        { capability: 'planning', required: true, ownerAgentId: 'ag_pm' },
        { capability: 'docs', required: false },
        { capability: 'delivery', required: true },
      ],
    })

    const assessed = assessProjectReadiness(project.id, { ...charter, exitCriteria: [] })
    expect(assessed.status).toBe('BLOCKED')
    expect(assessed.requiredCapabilities).toBe(2)
    expect(assessed.satisfiedRequiredCapabilities).toBe(1)
    expect(assessed.missingCapabilities).toEqual(['delivery'])
    expect(assessed.coverageSummary).toEqual({
      required: 2,
      satisfied: 1,
      optional: 1,
      unassigned: 1,
    })
    expect(assessed.blockers).toEqual(['Exit criteria are missing', 'Missing owners for required capabilities: delivery'])
    expect(assessed.nextStep).toBe('Define exit criteria and assign owners to the required capabilities before launch.')
    expect(assessed.capabilityCoverage).toEqual([
      expect.objectContaining({ capability: 'planning', status: 'SATISFIED' }),
      expect.objectContaining({ capability: 'docs', status: 'OPTIONAL' }),
      expect.objectContaining({ capability: 'delivery', status: 'UNASSIGNED' }),
    ])
  })

  it('projects a ready readiness summary when all blockers are cleared', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Readiness ready' })
    const charter = await createTeamCharter(project.id, {
      teamName: 'Core',
      mission: 'Ship the next slice',
      outcomeContract: 'Deliver the release path',
      ownerId: 'owner-1',
      authoritySummary: 'Can approve scope',
      exitCriteria: ['Acceptance approved'],
      capabilityCoverage: [{ capability: 'planning', required: true, ownerAgentId: 'ag_pm' }],
    })

    const assessed = assessProjectReadiness(project.id, charter)
    expect(assessed.status).toBe('READY')
    expect(assessed.blockers).toEqual([])
    expect(assessed.nextStep).toContain('launch-ready')
  })
})
