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

import { GET } from './route'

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

describe('/api/projects/[id]/run-review', () => {
  it('returns the latest run review summary for the project', async () => {
    const now = Date.now()

    sqliteMem
      .prepare(
        `INSERT INTO conversations (id, title, mode, agent_ids, pinned_message_ids, bookmarked_message_ids, archived, fs_write_approval_mode, project_id, auto_retro_enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('conv_project_a', 'Project A', 'single', '[]', '[]', '[]', 0, 'review', null, 1, now, now)

    const projectA = await createProject({
      name: 'Project A',
      goal: 'Review project A runs',
      primaryConversationId: 'conv_project_a',
    })

    sqliteMem
      .prepare(
        `INSERT INTO agents (id, name, avatar, description, capabilities, system_prompt, adapter_name, tool_names, workspace_path_allowlist, is_builtin, is_orchestrator, supports_vision, mcp_server_ids, skill_ids, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('agent_review', 'Review Agent', '🤖', 'Review agent', '[]', 'You are a reviewer', 'custom', '[]', '[]', 0, 0, 0, '[]', '[]', now)

    sqliteMem
      .prepare(
        `INSERT INTO agent_runs (id, conversation_id, agent_id, trigger_message_id, status, error, parent_run_id, usage, started_at, finished_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('run_project_a_old', 'conv_project_a', 'agent_review', null, 'complete', null, null, null, now + 10, now + 20)
    sqliteMem
      .prepare(
        `INSERT INTO agent_runs (id, conversation_id, agent_id, trigger_message_id, status, error, parent_run_id, usage, started_at, finished_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('run_project_a_new', 'conv_project_a', 'agent_review', null, 'complete', null, null, null, now + 30, now + 40)

    const response = await GET(new Request(`http://localhost/api/projects/${projectA.id}/run-review`), {
      params: Promise.resolve({ id: projectA.id }),
    })
    const body = (await response.json()) as {
      projectId: string | null
      projectName: string | null
      runId: string
      status: string
    }

    expect(response.status).toBe(200)
    expect(body.projectId).toBe(projectA.id)
    expect(body.projectName).toBe('Project A')
    expect(body.runId).toBe('run_project_a_new')
    expect(body.status).toBe('complete')
  })
})
