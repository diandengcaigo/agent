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
  createProjectApproval,
  listProjectApprovals,
  resolveProjectApproval,
} from './paac-approval-service'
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

describe('paac-approval-service', () => {
  it('creates pending approvals and lists them by project', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Approvals' })

    const approval = await createProjectApproval({
      projectId: project.id,
      riskLevel: 'medium',
      request: { action: 'run_command', command: 'pnpm build' },
    })

    expect(approval.id).toMatch(/^papr_/)
    expect(approval.status).toBe('PENDING')
    expect(approval.version).toBe(1)
    expect(await listProjectApprovals(project.id)).toMatchObject([{ id: approval.id }])

    const events = await listProjectEvents(project.id)
    expect(events.map((event) => event.type)).toEqual(['project.created', 'approval.requested'])
  })

  it('approves or rejects only pending approvals with the expected version', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Resolve approvals' })
    const approval = await createProjectApproval({
      projectId: project.id,
      riskLevel: 'high',
      request: { action: 'write_file' },
    })

    const approved = await resolveProjectApproval(approval.id, {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'user',
      decisionReason: 'accepted',
    })

    expect(approved.status).toBe('APPROVED')
    expect(approved.resolvedBy).toBe('user')
    expect(approved.version).toBe(2)
    await expect(
      resolveProjectApproval(approval.id, {
        expectedVersion: 1,
        status: 'REJECTED',
        resolvedBy: 'user',
      }),
    ).rejects.toThrow('PAAC_APPROVAL_VERSION_CONFLICT')

    const events = await listProjectEvents(project.id)
    expect(events.map((event) => event.type)).toEqual([
      'project.created',
      'approval.requested',
      'approval.resolved',
    ])
  })
})
