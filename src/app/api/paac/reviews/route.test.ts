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

describe('/api/paac/reviews', () => {
  it('summarizes and creates review cycles', async () => {
    const now = Date.now()
    sqliteMem.prepare(
      `INSERT INTO conversations (id, title, mode, agent_ids, pinned_message_ids, bookmarked_message_ids, archived, fs_write_approval_mode, auto_retro_enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run('conv_review_console', 'Review Console', 'single', '[]', '[]', '[]', 0, 'review', 1, now, now)

    const project = await createProject({
      name: 'Review Console Project',
      goal: 'Expose reviews',
      primaryConversationId: 'conv_review_console',
    })

    sqliteMem.prepare(
      `INSERT INTO agents (id, name, avatar, description, capabilities, system_prompt, adapter_name, tool_names, workspace_path_allowlist, is_builtin, is_orchestrator, supports_vision, mcp_server_ids, skill_ids, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run('ag_target_review', 'Target Review', '🤖', 'Review target', '[]', 'You are a target', 'custom', '[]', '[]', 0, 0, 0, '[]', '[]', now)
    const summaryResponse = await GET()
    const summary = (await summaryResponse.json()) as { reviewCycleCount: number; openReviewCycleCount: number }
    expect(summaryResponse.status).toBe(200)
    expect(summary.reviewCycleCount).toBe(0)
    expect(summary.openReviewCycleCount).toBe(0)

    const createResponse = await POST(
      new Request('http://localhost/api/paac/reviews', {
        method: 'POST',
        body: JSON.stringify({
          revieweeAgentId: 'ag_target_review',
          conversationId: project.primaryConversationId,
          reviewPrompt: 'Please review this work',
        }),
      }),
    )
    const created = (await createResponse.json()) as { cycle: { id: string; status: string; revieweeAgentId: string } }

    expect(createResponse.status).toBe(201)
    expect(created.cycle.status).toBe('pending')
    expect(created.cycle.revieweeAgentId).toBe('ag_target_review')

    const postSummaryResponse = await GET()
    const postSummary = (await postSummaryResponse.json()) as { reviewCycleCount: number; openReviewCycleCount: number }
    expect(postSummary.reviewCycleCount).toBe(1)
    expect(postSummary.openReviewCycleCount).toBe(1)
  })
})
