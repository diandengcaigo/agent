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

describe('project worker console route', () => {
  it('returns a router summary for the project', async () => {
    const now = Date.now()
    sqliteMem
      .prepare(
        "INSERT INTO conversations (id, title, mode, agent_ids, pinned_message_ids, bookmarked_message_ids, archived, fs_write_approval_mode, auto_retro_enabled, created_at, updated_at) VALUES (?, ?, 'single', '[]', '[]', '[]', 0, 'review', 1, ?, ?)",
      )
      .run('conv_project', 'Project chat', now, now)
    sqliteMem
      .prepare(
        'INSERT INTO projects (id, name, goal, status, primary_conversation_id, owner_id, autonomy_level, spent_tokens, spent_cost_micros, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run('prj_1', 'Project 1', 'Ship the feature', 'EXECUTING', 'conv_project', 'local-user', 1, 0, 0, 1, now, now)
    sqliteMem
      .prepare(
        'INSERT INTO workspaces (id, conversation_id, root_path, mode, bound_path, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run('ws_1', 'conv_project', 'E:/bitdance-agenthub/.agenthub-data/workspaces/conv_project', 'sandbox', null, now)
    sqliteMem
      .prepare(
        'INSERT INTO worker_nodes (id, name, status, capability_tags, lease_owner, heartbeat_at, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run('worker_router_1', 'Router Worker', 'standby', '["implementation","workspace","bash"]', null, now, 'ready', now, now)
    sqliteMem
      .prepare(
        'INSERT INTO project_tasks (id, project_id, title, description, status, kind, assignee_agent_id, lease_owner, lease_expires_at, version, created_at, updated_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run('task_1', 'prj_1', 'Implement worker console', 'Add the project worker console', 'READY', 'implementation', null, null, null, 1, now, now, null)

    const request = new Request('http://localhost/api/projects/prj_1/worker-console?workerId=worker_router_1')
    const response = await GET(request as never, { params: Promise.resolve({ id: 'prj_1' }) })
    const body = (await response.json()) as { workerPresent: boolean; readyTaskCount: number; workspacePresent: boolean }

    expect(response.status).toBe(200)
    expect(body.workerPresent).toBe(true)
    expect(body.readyTaskCount).toBe(1)
    expect(body.workspacePresent).toBe(true)
  })

  it('routes a worker onto a ready task', async () => {
    const now = Date.now()
    sqliteMem
      .prepare(
        "INSERT INTO conversations (id, title, mode, agent_ids, pinned_message_ids, bookmarked_message_ids, archived, fs_write_approval_mode, auto_retro_enabled, created_at, updated_at) VALUES (?, ?, 'single', '[]', '[]', '[]', 0, 'review', 1, ?, ?)",
      )
      .run('conv_project', 'Project chat', now, now)
    sqliteMem
      .prepare(
        'INSERT INTO projects (id, name, goal, status, primary_conversation_id, owner_id, autonomy_level, spent_tokens, spent_cost_micros, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run('prj_1', 'Project 1', 'Ship the feature', 'EXECUTING', 'conv_project', 'local-user', 1, 0, 0, 1, now, now)
    sqliteMem
      .prepare(
        'INSERT INTO workspaces (id, conversation_id, root_path, mode, bound_path, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run('ws_1', 'conv_project', 'E:/bitdance-agenthub/.agenthub-data/workspaces/conv_project', 'sandbox', null, now)
    sqliteMem
      .prepare(
        'INSERT INTO worker_nodes (id, name, status, capability_tags, lease_owner, heartbeat_at, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run('worker_router_1', 'Router Worker', 'standby', '["implementation","workspace","bash"]', null, now, 'ready', now, now)
    sqliteMem
      .prepare(
        'INSERT INTO project_tasks (id, project_id, title, description, status, kind, assignee_agent_id, lease_owner, lease_expires_at, version, created_at, updated_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run('task_1', 'prj_1', 'Implement worker console', 'Add the project worker console', 'READY', 'implementation', null, null, null, 1, now, now, null)

    const request = new Request('http://localhost/api/projects/prj_1/worker-console', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workerId: 'worker_router_1' }),
    })
    const response = await POST(request as never, { params: Promise.resolve({ id: 'prj_1' }) })
    const body = (await response.json()) as {
      claimedTask?: { id: string }
      worker?: { status: string; leaseOwner: string | null }
      router?: { readyTaskCount: number }
    }

    expect(response.status).toBe(200)
    expect(body.claimedTask?.id).toBe('task_1')
    expect(body.worker?.status).toBe('busy')
    expect(body.worker?.leaseOwner).toBe('task_1')
    expect(body.router?.readyTaskCount).toBe(0)
  })
})

