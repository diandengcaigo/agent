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
  createTeamCharter,
  getTeamCharter,
  getTeamCharterReadiness,
  listTeamCharters,
  updateTeamCharter,
} from './team-charter-service'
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

describe('team-charter-service', () => {
  it('creates a blocked charter until exit criteria and required owners are provided', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Team charter' })

    const teamCharter = await createTeamCharter(project.id, {
      teamName: 'Core',
      mission: 'Ship the next enterprise slice',
      outcomeContract: 'Deliver a production-ready release path',
      ownerId: 'owner-1',
      authoritySummary: 'Can approve scope and release sequencing',
      exitCriteria: [],
      capabilityCoverage: [
        { capability: 'planning', required: true, ownerAgentId: 'ag_pm' },
        { capability: 'delivery', required: true },
      ],
    })

    expect(teamCharter.id).toMatch(/^tc_/)
    expect(teamCharter.readinessStatus).toBe('BLOCKED')
    expect(teamCharter.readinessReason).toBe('Exit criteria are missing')
    expect(teamCharter.version).toBe(1)

    await expect(getTeamCharter(project.id)).resolves.toMatchObject({
      id: teamCharter.id,
      teamName: 'Core',
    })
    await expect(getTeamCharterReadiness(project.id)).resolves.toMatchObject({
      teamCharter: { id: teamCharter.id },
      readiness: {
        status: 'BLOCKED',
        blockers: ['Exit criteria are missing', 'Missing owners for required capabilities: delivery'],
        missingCapabilities: ['delivery'],
        totalRequiredCapabilities: 2,
        satisfiedRequiredCapabilities: 1,
        coverageSummary: {
          required: 2,
          satisfied: 1,
          optional: 0,
          unassigned: 1,
        },
      },
    })
    expect(await listTeamCharters()).toEqual([expect.objectContaining({ id: teamCharter.id })])

    const events = await listProjectEvents(project.id)
    expect(events.map((event) => event.type)).toEqual(['project.created', 'team_charter.created'])
  })

  it('updates charter readiness and rejects stale versions', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Update team charter' })
    const created = await createTeamCharter(project.id, {
      teamName: 'Core',
      mission: 'Ship the next enterprise slice',
      outcomeContract: 'Deliver a production-ready release path',
      ownerId: 'owner-1',
      authoritySummary: 'Can approve scope and release sequencing',
      exitCriteria: ['Acceptance criteria approved'],
      capabilityCoverage: [{ capability: 'planning', required: true }],
    })

    const updated = await updateTeamCharter(project.id, {
      expectedVersion: created.version,
      teamName: 'Core',
      mission: 'Ship the next enterprise slice',
      outcomeContract: 'Deliver a production-ready release path',
      ownerId: 'owner-1',
      authoritySummary: 'Can approve scope and release sequencing',
      exitCriteria: ['Acceptance criteria approved', 'Owner signoff recorded'],
      capabilityCoverage: [{ capability: 'planning', required: true, ownerAgentId: 'ag_pm' }],
    })

    expect(updated.version).toBe(2)
    expect(updated.readinessStatus).toBe('READY')
    expect(updated.readinessReason).toBeNull()
    await expect(getTeamCharterReadiness(project.id)).resolves.toMatchObject({
      readiness: {
        status: 'READY',
        blockers: [],
        nextStep: expect.stringContaining('launch-ready'),
      },
    })

    await expect(
      updateTeamCharter(project.id, {
        expectedVersion: 1,
        teamName: 'Core',
        mission: 'Ship the next enterprise slice',
        outcomeContract: 'Deliver a production-ready release path',
        ownerId: 'owner-1',
        authoritySummary: 'Can approve scope and release sequencing',
        exitCriteria: ['Acceptance criteria approved'],
        capabilityCoverage: [{ capability: 'planning', required: true, ownerAgentId: 'ag_pm' }],
      }),
    ).rejects.toThrow('TEAM_CHARTER_VERSION_CONFLICT')

    const events = await listProjectEvents(project.id)
    expect(events.map((event) => event.type)).toEqual([
      'project.created',
      'team_charter.created',
      'team_charter.updated',
    ])
  })
})
