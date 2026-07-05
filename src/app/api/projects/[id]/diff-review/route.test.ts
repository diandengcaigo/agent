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

describe('/api/projects/[id]/diff-review', () => {
  it('returns the latest diff review summary for the project', async () => {
    const now = Date.now()

    sqliteMem
      .prepare(
        `INSERT INTO conversations (id, title, mode, agent_ids, pinned_message_ids, bookmarked_message_ids, archived, fs_write_approval_mode, auto_retro_enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('conv_project_a', 'Project A', 'single', '[]', '[]', '[]', 0, 'review', 1, now, now)

    const project = await createProject({
      name: 'Project A',
      goal: 'Review diff artifacts',
      primaryConversationId: 'conv_project_a',
    })

    sqliteMem
      .prepare(
        `INSERT INTO agents (id, name, avatar, description, capabilities, system_prompt, adapter_name, tool_names, workspace_path_allowlist, is_builtin, is_orchestrator, supports_vision, mcp_server_ids, skill_ids, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('agent_diff', 'Diff Agent', '🤖', 'Diff agent', '[]', 'You are a reviewer', 'custom', '[]', '[]', 0, 0, 0, '[]', '[]', now)

    sqliteMem
      .prepare(
        `INSERT INTO artifacts (id, conversation_id, type, title, content, version, parent_artifact_id, created_by_agent_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        'art_diff',
        'conv_project_a',
        'diff',
        'Project diff',
        JSON.stringify({
          type: 'diff',
          targetArtifactId: 'target_1',
          hunks: [
            {
              oldStart: 1,
              oldLines: 1,
              newStart: 1,
              newLines: 1,
              lines: ['-old', '+new'],
            },
          ],
          applied: true,
        }),
        1,
        null,
        'agent_diff',
        now + 10,
      )

    const response = await GET(new Request(`http://localhost/api/projects/${project.id}/diff-review`), {
      params: Promise.resolve({ id: project.id }),
    })
    const body = (await response.json()) as {
      projectId: string | null
      artifactId: string | null
      hunkCount: number
      status: string
    }

    expect(response.status).toBe(200)
    expect(body.projectId).toBe(project.id)
    expect(body.artifactId).toBe('art_diff')
    expect(body.hunkCount).toBe(1)
    expect(body.status).toBe('ready')
  })
})
