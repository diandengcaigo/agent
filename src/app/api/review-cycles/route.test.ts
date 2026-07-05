import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'

let sqliteMem: Database.Database
type TestDb = {
  query: {
    reviewCycles: {
      findMany: (args?: unknown) => Promise<Array<{ id: string; status: string }>>
    }
  }
}
type TestGlobal = typeof globalThis & { __testDb?: TestDb }

function testDb(): TestDb {
  const db = (globalThis as TestGlobal).__testDb
  if (!db) throw new Error('test db is not initialized')
  return db
}

vi.mock('@/db/client', () => ({
  get db() {
    return testDb()
  },
  schema,
}))

vi.mock('@/server/review-service', () => ({
  createReviewCycle: vi.fn(),
}))

import { GET } from './route'

beforeEach(() => {
  sqliteMem = new Database(':memory:')
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema }) as unknown as TestDb

  const now = Date.now()
  sqliteMem.prepare(
    `INSERT INTO agents (id, name, avatar, description, capabilities, system_prompt, adapter_name, tool_names, workspace_path_allowlist, is_builtin, is_orchestrator, supports_vision, mcp_server_ids, skill_ids, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run('ag_review_target', 'Review Target', '🤖', 'target', '[]', 'You are an agent', 'custom', '[]', '[]', 0, 0, 0, '[]', '[]', now)
  sqliteMem.prepare(
    `INSERT INTO conversations (id, title, mode, agent_ids, pinned_message_ids, bookmarked_message_ids, archived, fs_write_approval_mode, auto_retro_enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run('conv_review_1', 'Review 1', 'single', JSON.stringify(['ag_review_target']), '[]', '[]', 0, 'review', 1, now, now)
  sqliteMem.prepare(
    `INSERT INTO review_cycles (id, conversation_id, reviewer_agent_id, reviewee_agent_id, trigger, status, review_prompt, feedback, strengths, improvements, created_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run('rc_old', 'conv_review_1', null, 'ag_review_target', 'manual', 'pending', null, null, null, null, now - 1000, null)
  sqliteMem.prepare(
    `INSERT INTO review_cycles (id, conversation_id, reviewer_agent_id, reviewee_agent_id, trigger, status, review_prompt, feedback, strengths, improvements, created_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run('rc_new', 'conv_review_1', null, 'ag_review_target', 'manual', 'completed', null, null, null, null, now, null)
})

afterEach(() => {
  sqliteMem.close()
  ;(globalThis as TestGlobal).__testDb = undefined
})

describe('/api/review-cycles', () => {
  it('returns review cycles in newest-first order', async () => {
    const response = await GET()
    const body = (await response.json()) as { cycles: Array<{ id: string; status: string }> }

    expect(response.status).toBe(200)
    expect(body.cycles).toHaveLength(2)
    expect(body.cycles[0].id).toBe('rc_new')
    expect(body.cycles[1].id).toBe('rc_old')
  })
})
