import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import {
  createAgentLifecycleSubject,
  getAgentLifecycleSummary,
  listAgentLifecycleEvents,
  listAgentLifecycleSubjects,
  replaceAgentLifecycleSubject,
  transitionAgentLifecycleSubject,
} from './agent-lifecycle-service'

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

describe('agent-lifecycle-service', () => {
  it('creates agent/team lifecycle subjects and records transitions', async () => {
    const definition = await createAgentLifecycleSubject({
      subjectType: 'definition',
      name: 'Core Agent',
      description: 'Orchestrates core work',
      ownerId: 'owner-1',
    })
    const version = await createAgentLifecycleSubject({
      subjectType: 'version',
      name: 'Core Agent v1',
      ownerId: 'owner-1',
      parentId: definition.id,
      status: 'active',
      stateTransferBundle: { release: 'v1.0.0' },
    })
    const instance = await createAgentLifecycleSubject({
      subjectType: 'instance',
      name: 'Core Agent Instance',
      ownerId: 'owner-1',
      parentId: version.id,
    })
    const team = await createAgentLifecycleSubject({
      subjectType: 'team',
      name: 'Core Team',
      ownerId: 'owner-1',
      parentId: definition.id,
      status: 'active',
    })

    const draining = await transitionAgentLifecycleSubject({
      subjectId: instance.id,
      nextStatus: 'draining',
      actorId: 'owner-1',
      reason: 'handover to new instance',
      stateTransferBundle: { cursor: 12 },
    })
    const terminated = await transitionAgentLifecycleSubject({
      subjectId: draining.id,
      nextStatus: 'terminated',
      actorId: 'owner-1',
      reason: 'replacement complete',
    })

    expect(definition.id).toMatch(/^alc_/)
    expect(version.parentId).toBe(definition.id)
    expect(instance.parentId).toBe(version.id)
    expect(team.parentId).toBe(definition.id)
    expect(terminated.status).toBe('terminated')
    expect(terminated.currentVersion).toBe(3)

    const subjects = await listAgentLifecycleSubjects()
    expect(subjects.map((subject) => subject.id)).toEqual(expect.arrayContaining([
      definition.id,
      version.id,
      terminated.id,
      team.id,
    ]))

    const events = await listAgentLifecycleEvents(instance.id)
    expect(events.map((event) => event.eventType)).toEqual(['terminated', 'drain_requested', 'created'])

    const summary = await getAgentLifecycleSummary()
    expect(summary.totals.subjects).toBe(4)
    expect(summary.totals.byType.definition).toBe(1)
    expect(summary.totals.byType.version).toBe(1)
    expect(summary.totals.byType.instance).toBe(1)
    expect(summary.totals.byType.team).toBe(1)
    expect(summary.totals.byStatus.terminated).toBe(1)
    expect(summary.totals.byStatus.active).toBe(2)
    expect(summary.totals.byStatus.draft).toBe(1)
  })

  it('creates a replacement subject with a state transfer bundle', async () => {
    const source = await createAgentLifecycleSubject({
      subjectType: 'instance',
      name: 'Source Agent',
      ownerId: 'owner-1',
      description: 'Old instance',
      status: 'active',
      stateTransferBundle: { cursor: 7 },
    })

    const result = await replaceAgentLifecycleSubject({
      subjectId: source.id,
      replacementName: 'Replacement Agent',
      actorId: 'owner-1',
      reason: 'handover to replacement',
      stateTransferBundle: { cursor: 12, note: 'carry forward' },
    })

    expect(result.source.status).toBe('draining')
    expect(result.replacement.parentId).toBe(source.id)
    expect(result.replacement.status).toBe('active')
    expect(result.stateTransferBundle).toMatchObject({
      kind: 'agent_lifecycle_state_transfer',
      reason: 'handover to replacement',
      sourceSubject: { id: source.id, status: 'active' },
      replacementSubject: { name: 'Replacement Agent', status: 'active' },
      upstreamBundle: { cursor: 12, note: 'carry forward' },
    })

    const events = await listAgentLifecycleEvents(source.id)
    expect(events.map((event) => event.eventType)).toEqual(['replace_requested', 'created'])
  })
})
