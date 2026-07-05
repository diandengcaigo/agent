import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createConversation } from '@/server/conversation-service'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import {
  buildConversationContextCompactionPlan,
  getConversationContextSnapshot,
  previewConversationContextMerge,
} from './context-broker-service'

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

describe('context-broker-service', () => {
  it('builds a durable snapshot and merge preview from conversation history', async () => {
    const conversation = await createConversation({
      mode: 'single',
      agentIds: ['ag_orchestrator'],
      title: 'Snapshot',
    })
    const now = Date.now()

    await sqliteMem
      .prepare(
        'INSERT INTO messages (id, conversation_id, role, agent_id, parts, status, parent_message_id, mentioned_agent_ids, run_id, usage, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(
        'msg_1',
        conversation.id,
        'user',
        null,
        JSON.stringify([{ type: 'text', content: 'Hello' }]),
        'complete',
        null,
        JSON.stringify([]),
        null,
        null,
        now - 2000,
      )
    await sqliteMem
      .prepare(
        'INSERT INTO messages (id, conversation_id, role, agent_id, parts, status, parent_message_id, mentioned_agent_ids, run_id, usage, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(
        'msg_2',
        conversation.id,
        'agent',
        'ag_orchestrator',
        JSON.stringify([{ type: 'text', content: 'Reply' }]),
        'complete',
        null,
        JSON.stringify([]),
        null,
        null,
        now - 1000,
      )
    await sqliteMem
      .prepare(
        'INSERT INTO conversation_context_summaries (id, conversation_id, summary, covered_until_message_id, covered_until_created_at, source_message_count, token_estimate, model_provider, model_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(
        'ctx_1',
        conversation.id,
        'Earlier work summarized',
        'msg_1',
        now - 2000,
        1,
        20,
        null,
        null,
        now - 500,
      )

    const snapshot = await getConversationContextSnapshot(conversation.id)
    const preview = await previewConversationContextMerge(conversation.id)
    const plan = await buildConversationContextCompactionPlan(conversation.id)

    expect(snapshot.totalMessages).toBe(2)
    expect(snapshot.latestSummary?.coveredUntilMessageId).toBe('msg_1')
    expect(snapshot.mergeCandidateCount).toBe(1)
    expect(preview.candidateMessageIds).toEqual(['msg_2'])
    expect(plan.action).toBe('continue')
    expect(plan.candidateMessageIds).toEqual(['msg_2'])
    expect(plan.mergeStrategy).toMatchObject({
      mode: 'single_summary',
      batchSize: 12,
      parallelBatches: 1,
    })
  })
})
