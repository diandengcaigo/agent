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
  createStaffingAssignment,
  getStaffingReadiness,
  listStaffingAssignments,
  updateStaffingAssignment,
} from './staffing-service'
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

describe('staffing-service', () => {
  it('projects staffing readiness from assignments and events', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Staffing' })

    await expect(getStaffingReadiness(project.id)).resolves.toMatchObject({
      status: 'BLOCKED',
      reason: 'Staffing model is empty',
      blockers: ['Staffing model is empty'],
      nextStep: 'Assign roles, backups, and dependency contracts before execution.',
    })

    const assignment = await createStaffingAssignment(project.id, {
      roleName: 'Lead',
      assigneeId: 'ag_lead',
      backupAssigneeId: 'ag_backup',
      capacityPercent: 80,
      handoverSummary: 'Ready for transfer',
      dependencyTeam: 'platform',
      dependencyContract: 'Shared boundary approved',
      status: 'STAFFED',
    })

    expect(assignment.id).toMatch(/^sta_/)
    expect(await listStaffingAssignments(project.id)).toEqual([expect.objectContaining({ id: assignment.id })])

    const readiness = await getStaffingReadiness(project.id)
    expect(readiness).toMatchObject({
      status: 'READY',
      totalAssignments: 1,
      openAssignments: 0,
      staffedAssignments: 1,
      handedOffAssignments: 0,
      missingBackups: 0,
      missingHandoverSummaries: 0,
      missingDependencyContracts: 0,
      capacitySummary: {
        requested: 80,
        averageCapacityPercent: 80,
      },
      dependencySummary: {
        linkedAssignments: 1,
        missingContracts: 0,
      },
      handoverSummary: {
        documentedAssignments: 1,
        missingDocuments: 0,
      },
      blockers: [],
      nextStep: 'Staffing is launch-ready. Keep backups and handover documentation current as work moves.',
    })

    const events = await listProjectEvents(project.id)
    expect(events.map((event) => event.type)).toEqual(['project.created', 'staffing.created'])
  })

  it('supports optimistic updates', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Staffing updates' })
    const assignment = await createStaffingAssignment(project.id, {
      roleName: 'Operator',
      assigneeId: 'ag_op',
      capacityPercent: 60,
    })

    const updated = await updateStaffingAssignment(assignment.id, {
      expectedVersion: assignment.version,
      backupAssigneeId: 'ag_backup',
      handoverSummary: 'Backed up and ready',
      dependencyTeam: 'platform',
      dependencyContract: 'Escalation path agreed',
      status: 'HANDED_OFF',
    })

    expect(updated.version).toBe(assignment.version + 1)
    expect(updated.status).toBe('HANDED_OFF')
    expect(updated.backupAssigneeId).toBe('ag_backup')
    expect(updated.handoverSummary).toBe('Backed up and ready')
  })

  it('rejects updates when the assignment does not belong to the route project', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Staffing ownership' })
    const otherProject = await createProject({ name: 'Other', goal: 'Isolation check' })
    const assignment = await createStaffingAssignment(project.id, {
      roleName: 'Operator',
      assigneeId: 'ag_op',
      capacityPercent: 60,
    })

    await expect(
      updateStaffingAssignment(
        assignment.id,
        {
          expectedVersion: assignment.version,
          status: 'STAFFED',
        },
        otherProject.id,
      ),
    ).rejects.toThrow('Staffing assignment not found')
  })
})
