import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createProject } from '@/server/project-service'
import { createProjectTask } from '@/server/paac-task-service'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { GET, POST } from './route'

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

describe('/api/paac/worker-router', () => {
  it('summarizes and routes a ready task into a worktree lease', async () => {
    const now = Date.now()
    sqliteMem.prepare(
      `INSERT INTO conversations (id, title, mode, agent_ids, pinned_message_ids, bookmarked_message_ids, archived, fs_write_approval_mode, auto_retro_enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run('conv_router_1', 'Router Project', 'single', '[]', '[]', '[]', 0, 'review', 1, now, now)

    const project = await createProject({
      name: 'Router Project',
      goal: 'Route a task',
      primaryConversationId: 'conv_router_1',
    })
    await createProjectTask({ projectId: project.id, title: 'First task' })
    sqliteMem
      .prepare(
        `INSERT INTO worker_nodes (
          id, name, status, capability_tags, lease_owner, heartbeat_at, notes, created_at, updated_at
        ) VALUES (?, ?, 'standby', ?, NULL, ?, NULL, ?, ?)`,
      )
      .run('worker-a', 'Worker A', JSON.stringify(['fs', 'bash', 'implementation']), now, now, now)
    sqliteMem.prepare(
      `INSERT INTO workspaces (id, conversation_id, root_path, mode, bound_path, created_at) VALUES (?, ?, ?, 'sandbox', NULL, ?)`,
    ).run('ws_router_1', 'conv_router_1', `${process.cwd()}\\.tmp\\router-workspace`, now)

    const response = await POST(
      new Request('http://localhost/api/paac/worker-router', {
        method: 'POST',
        body: JSON.stringify({ projectId: project.id, workerId: 'worker-a' }),
      }),
    )
    const body = (await response.json()) as {
      claimedTask: { id: string; status: string } | null
      worktreeReservation: { status: string } | null
      worker: { id: string; status: string; leaseOwner: string | null } | null
      router: { readyTaskCount: number; workspacePresent: boolean; workerPresent: boolean; workerStatus: string | null }
    }

    expect(response.status).toBe(200)
    expect(body.claimedTask?.status).toBe('RUNNING')
    expect(body.worktreeReservation?.status).toBe('admitted')
    expect(body.worker?.status).toBe('busy')
    expect(body.worker?.leaseOwner).toBe(body.claimedTask?.id)
    expect(body.router.readyTaskCount).toBe(0)
    expect(body.router.workspacePresent).toBe(true)
    expect(body.router.workerPresent).toBe(true)
    expect(body.router.workerStatus).toBe('busy')

    const summaryResponse = await GET(
      new Request(`http://localhost/api/paac/worker-router?projectId=${project.id}&workerId=worker-a`),
    )
    const summary = (await summaryResponse.json()) as { workspacePresent: boolean; workerPresent: boolean; workerStatus: string | null }
    expect(summaryResponse.status).toBe(200)
    expect(summary.workspacePresent).toBe(true)
    expect(summary.workerPresent).toBe(true)
    expect(summary.workerStatus).toBe('busy')
  })
})
