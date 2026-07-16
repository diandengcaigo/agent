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

import { createCronJob, deleteCronJob, updateCronJob } from './cron-service'

function parseAuditMetadata(metadata: string | null): Record<string, unknown> {
  return metadata ? (JSON.parse(metadata) as Record<string, unknown>) : {}
}

function seedAgentAndConversation(sqlite: Database.Database) {
  const now = Date.now()
  sqlite.prepare(
    `INSERT INTO agents (id, name, avatar, description, capabilities, system_prompt, adapter_name, tool_names, workspace_path_allowlist, is_builtin, is_orchestrator, supports_vision, mcp_server_ids, skill_ids, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run('ag_cron', 'Cron Agent', '🤖', 'Cron test agent', '[]', 'You are an agent', 'custom', '[]', '[]', 0, 0, 0, '[]', '[]', now)
  sqlite.prepare(
    `INSERT INTO conversations (id, title, mode, agent_ids, pinned_message_ids, bookmarked_message_ids, archived, fs_write_approval_mode, auto_retro_enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run('conv_cron', 'Cron Test Conversation', 'single', JSON.stringify(['ag_cron']), '[]', '[]', 0, 'review', 1, now, now)
}

beforeEach(() => {
  sqliteMem = new Database(':memory:')
  sqliteMem.pragma('foreign_keys = ON')
  bootstrapDatabase(sqliteMem)
  seedAgentAndConversation(sqliteMem)
  ;(globalThis as TestGlobal).__testDb = drizzle(sqliteMem, { schema })
})

afterEach(() => {
  sqliteMem.close()
  ;(globalThis as TestGlobal).__testDb = undefined
})

describe('cron-service audit', () => {
  it('records create, update, and delete audit rows', async () => {
    const created = await createCronJob({
      name: 'Daily',
      schedule: '5 min',
      prompt: 'Ping',
      skillIds: ['skill_a'],
      agentId: 'ag_cron',
      conversationId: 'conv_cron',
      enabled: true,
    })

    await updateCronJob(created.id, {
      name: 'Daily Updated',
      enabled: false,
    })

    await deleteCronJob(created.id)

    const auditRows = await (globalThis as TestGlobal).__testDb!.query.auditEvents.findMany()
    expect(auditRows).toHaveLength(3)
    expect(auditRows.map((row) => row.action)).toEqual(['created', 'updated', 'deleted'])

    const createdMeta = parseAuditMetadata(auditRows[0].metadata)
    expect(createdMeta.resourceType).toBe('cron-job')
    expect(createdMeta.changeSummary).toEqual({
      name: 'Daily',
      schedule: '5 min',
      enabled: true,
      skillIds: ['skill_a'],
      agentId: 'ag_cron',
      conversationId: 'conv_cron',
    })
  })
})
