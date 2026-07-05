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

import { getLatestProjectDiffReviewSummary } from './project-diff-review'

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

describe('project diff review summary', () => {
  it('returns the latest diff artifact for the requested project only', async () => {
    const now = Date.now()

    sqliteMem
      .prepare(
        `INSERT INTO conversations (id, title, mode, agent_ids, pinned_message_ids, bookmarked_message_ids, archived, fs_write_approval_mode, auto_retro_enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('conv_project_a', 'Project A', 'single', '[]', '[]', '[]', 0, 'review', 1, now, now)
    sqliteMem
      .prepare(
        `INSERT INTO conversations (id, title, mode, agent_ids, pinned_message_ids, bookmarked_message_ids, archived, fs_write_approval_mode, auto_retro_enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('conv_project_b', 'Project B', 'single', '[]', '[]', '[]', 0, 'review', 1, now + 1, now + 1)

    const projectA = await createProject({
      name: 'Project A',
      goal: 'Review diff artifacts',
      primaryConversationId: 'conv_project_a',
    })
    await createProject({
      name: 'Project B',
      goal: 'Compete with a later diff',
      primaryConversationId: 'conv_project_b',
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
        'art_a_old',
        'conv_project_a',
        'diff',
        'Project A diff old',
        JSON.stringify({
          type: 'diff',
          targetArtifactId: 'target_a',
          hunks: [
            {
              oldStart: 1,
              oldLines: 1,
              newStart: 1,
              newLines: 1,
              lines: ['-old', '+new'],
            },
          ],
          applied: false,
        }),
        1,
        null,
        'agent_diff',
        now + 10,
      )
    sqliteMem
      .prepare(
        `INSERT INTO artifacts (id, conversation_id, type, title, content, version, parent_artifact_id, created_by_agent_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        'art_a_new',
        'conv_project_a',
        'diff',
        'Project A diff new',
        JSON.stringify({
          type: 'diff',
          targetArtifactId: 'target_a_2',
          hunks: [
            {
              oldStart: 10,
              oldLines: 2,
              newStart: 10,
              newLines: 3,
              lines: [' context', '-before', '+after', '+after2'],
            },
            {
              oldStart: 30,
              oldLines: 1,
              newStart: 31,
              newLines: 1,
              lines: ['-remove', '+insert'],
            },
          ],
          applied: true,
        }),
        2,
        'art_a_old',
        'agent_diff',
        now + 20,
      )
    sqliteMem
      .prepare(
        `INSERT INTO artifacts (id, conversation_id, type, title, content, version, parent_artifact_id, created_by_agent_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        'art_b_newer',
        'conv_project_b',
        'diff',
        'Project B diff newer',
        JSON.stringify({
          type: 'diff',
          targetArtifactId: 'target_b',
          hunks: [
            {
              oldStart: 1,
              oldLines: 1,
              newStart: 1,
              newLines: 1,
              lines: ['-x', '+y'],
            },
          ],
          applied: false,
        }),
        1,
        null,
        'agent_diff',
        now + 100,
      )

    const summary = await getLatestProjectDiffReviewSummary(projectA.id)

    expect(summary.projectId).toBe(projectA.id)
    expect(summary.artifactId).toBe('art_a_new')
    expect(summary.hunkCount).toBe(2)
    expect(summary.addedLineCount).toBe(3)
    expect(summary.removedLineCount).toBe(2)
    expect(summary.applied).toBe(true)
  })
})
