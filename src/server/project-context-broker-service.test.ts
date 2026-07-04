import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createConversation } from '@/server/conversation-service'
import { createProject } from '@/server/project-service'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import { getProjectContextBrokerSummary } from './project-context-broker-service'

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

describe('project-context-broker-service', () => {
  it('blocks when the project has no primary conversation', async () => {
    const project = await createProject({ name: 'PAAC', goal: 'Context broker' })

    const summary = await getProjectContextBrokerSummary(project.id)
    expect(summary.status).toBe('BLOCKED')
    expect(summary.primaryConversationId).toBeNull()
    expect(summary.blockers).toContain('Primary conversation is missing')
  })

  it('summarizes snapshot and merge preview for the primary conversation', async () => {
    const conversation = await createConversation({
      mode: 'single',
      agentIds: ['ag_orchestrator'],
      title: 'Primary',
    })
    const project = await createProject({
      name: 'PAAC',
      goal: 'Context broker',
      primaryConversationId: conversation.id,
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

    const summary = await getProjectContextBrokerSummary(project.id)
    expect(summary.status).toBe('BLOCKED')
    expect(summary.primaryConversationId).toBe(conversation.id)
    expect(summary.snapshot?.conversationId).toBe(conversation.id)
    expect(summary.mergePreview?.conversationId).toBe(conversation.id)
  })
})
