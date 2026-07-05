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
  createWorkIntakeItem,
  getWorkIntakeReadiness,
  listWorkIntakeItems,
  updateWorkIntakeItem,
} from './work-intake-service'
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

describe('work-intake-service', () => {
  it('tracks intake readiness and append-only intake events', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Work intake' })

    await expect(getWorkIntakeReadiness(project.id)).resolves.toMatchObject({
      status: 'BLOCKED',
      reason: 'Work intake is empty',
      blockers: ['Work intake is empty'],
      nextStep: 'Capture incoming work items, assign an owner, and define cadence before starting execution.',
    })

    const item = await createWorkIntakeItem(project.id, {
      title: 'Route enterprise work',
      description: 'Collect the next batch of work',
      sourceType: 'ops',
      priority: 'P1',
      cadence: 'weekly',
      ownerId: 'owner-1',
      notes: 'Follows decision ledger',
    })

    expect(item.id).toMatch(/^wki_/)
    expect(item.status).toBe('NEW')
    expect(await listWorkIntakeItems(project.id)).toEqual([expect.objectContaining({ id: item.id })])

    const readiness = await getWorkIntakeReadiness(project.id)
    expect(readiness).toMatchObject({
      status: 'READY',
      totalItems: 1,
      openItems: 1,
      highestPriority: 'P1',
      cadence: 'weekly',
      blockers: [],
      nextStep: 'Work intake is launch-ready. Continue accepting, prioritizing, and converting items into execution.',
      prioritySummary: { P0: 0, P1: 1, P2: 0, P3: 0 },
      sourceTypeSummary: { idea: 0, user: 0, issue: 0, ops: 1, approval: 0 },
      statusSummary: { NEW: 1, ACCEPTED: 0, DEFERRED: 0, CONVERTED: 0 },
    })

    const events = await listProjectEvents(project.id)
    expect(events.map((event) => event.type)).toEqual(['project.created', 'work_intake.created'])
  })

  it('supports optimistic updates and status transitions', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Work intake updates' })
    const item = await createWorkIntakeItem(project.id, {
      title: 'Queue item',
      sourceType: 'idea',
      priority: 'P2',
      cadence: 'ad-hoc',
    })

    const updated = await updateWorkIntakeItem(item.id, {
      expectedVersion: item.version,
      priority: 'P0',
      status: 'ACCEPTED',
      ownerId: 'owner-2',
    })

    expect(updated.version).toBe(item.version + 1)
    expect(updated.priority).toBe('P0')
    expect(updated.status).toBe('ACCEPTED')
    expect(updated.ownerId).toBe('owner-2')

    await expect(
      updateWorkIntakeItem(item.id, {
        expectedVersion: item.version,
        status: 'DEFERRED',
      }),
    ).rejects.toThrow('WORK_INTAKE_VERSION_CONFLICT')
  })

  it('rejects updates when the item does not belong to the route project', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Work intake ownership' })
    const otherProject = await createProject({ name: 'Other', goal: 'Isolation check' })
    const item = await createWorkIntakeItem(project.id, {
      title: 'Queue item',
      sourceType: 'idea',
      priority: 'P2',
      cadence: 'ad-hoc',
    })

    await expect(
      updateWorkIntakeItem(
        item.id,
        {
          expectedVersion: item.version,
          status: 'ACCEPTED',
        },
        otherProject.id,
      ),
    ).rejects.toThrow('Work intake item not found')
  })
})
