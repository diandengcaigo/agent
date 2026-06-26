import { createHmac } from 'node:crypto'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

function testDb(): BetterSQLite3Database<typeof schema> {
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

// Mock agent-runner to avoid dynamic import + run spawn in tests
vi.mock('@/server/agent-runner', () => ({
  AgentRunner: {
    run: vi.fn(() => ({
      runId: 'run_test_001',
      promise: Promise.resolve({ outputMessageIds: [] }),
    })),
  },
}))

import {
  createSubscription,
  deleteSubscription,
  handleWebhookEvent,
  verifyWebhookSignature,
} from './webhook-service'

function sign(secret: string, payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex')
}

function seedAgentAndConversation() {
  const now = Date.now()
  const agentId = 'ag_test_agent'
  const convId = 'conv_test_001'
  const sqlite = sqliteMem
  sqlite.prepare('INSERT INTO agents (id, name, avatar, description, capabilities, system_prompt, adapter_name, tool_names, workspace_path_allowlist, is_builtin, is_orchestrator, supports_vision, mcp_server_ids, skill_ids, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    agentId, 'Test Agent', '🤖', 'A test agent', '[]', 'You are a test agent', 'custom', '[]', '[]', 0, 0, 0, '[]', '[]', now,
  )
  sqlite.prepare('INSERT INTO conversations (id, title, mode, agent_ids, pinned_message_ids, bookmarked_message_ids, archived, fs_write_approval_mode, auto_retro_enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    convId, 'Test Conversation', 'single', JSON.stringify([agentId]), '[]', '[]', 0, 'review', 1, now, now,
  )
  return { agentId, convId }
}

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

// ─── verifyWebhookSignature (pure function, no DB needed) ───
describe('verifyWebhookSignature', () => {
  it('accepts a matching HMAC-SHA256 signature', () => {
    const secret = 'webhook-secret'
    const payload = JSON.stringify({ action: 'opened', issue: 42 })
    expect(verifyWebhookSignature(secret, payload, sign(secret, payload))).toBe(true)
  })

  it('rejects signatures generated with the wrong secret', () => {
    const payload = JSON.stringify({ action: 'opened', issue: 42 })
    expect(
      verifyWebhookSignature('expected-secret', payload, sign('wrong-secret', payload)),
    ).toBe(false)
  })

  it('rejects tampered payloads and malformed signatures', () => {
    const secret = 'webhook-secret'
    const payload = JSON.stringify({ action: 'opened', issue: 42 })
    const signature = sign(secret, payload)
    expect(verifyWebhookSignature(secret, `${payload}\n`, signature)).toBe(false)
    expect(verifyWebhookSignature(secret, payload, signature.slice(1))).toBe(false)
  })

  it('rejects empty signature', () => {
    expect(verifyWebhookSignature('secret', 'payload', '')).toBe(false)
  })

  it('handles signatures with different length gracefully', () => {
    const secret = 'secret'
    const payload = 'hello'
    const shortSig = 'abc'
    expect(verifyWebhookSignature(secret, payload, shortSig)).toBe(false)
  })
})

// ─── createSubscription / deleteSubscription (CRUD with real DB) ───
describe('webhook subscription CRUD', () => {
  let agentId: string
  let convId: string

  beforeEach(() => {
    const seed = seedAgentAndConversation()
    agentId = seed.agentId
    convId = seed.convId
  })

  it('createSubscription creates a row in the database', async () => {
    const sub = await createSubscription({
      name: 'GitHub PR webhook',
      path: '/webhooks/github-pr',
      secret: 'gh_secret_123',
      prompt: 'Review the pull request',
      agentId,
      conversationId: convId,
    })

    expect(sub.id).toMatch(/^wh_/)
    expect(sub.name).toBe('GitHub PR webhook')
    expect(sub.path).toBe('/webhooks/github-pr')
    expect(sub.secret).toBe('gh_secret_123')
    expect(sub.enabled).toBe(true)
    expect(typeof sub.createdAt).toBe('number')

    // Verify it's queryable
    const db = testDb()
    const rows = await db.query.webhookSubscriptions.findMany()
    expect(rows.length).toBe(1)
  })

  it('createSubscription rejects duplicate name', async () => {
    await createSubscription({
      name: 'duplicate',
      path: '/webhooks/a',
      secret: 's1',
      prompt: 'p1',
      agentId,
      conversationId: convId,
    })
    await expect(
      createSubscription({
        name: 'duplicate',
        path: '/webhooks/b',
        secret: 's2',
        prompt: 'p2',
        agentId,
        conversationId: convId,
      }),
    ).rejects.toThrow(/name already taken/)
  })

  it('createSubscription rejects duplicate path', async () => {
    await createSubscription({
      name: 'webhook-a',
      path: '/webhooks/shared',
      secret: 's1',
      prompt: 'p1',
      agentId,
      conversationId: convId,
    })
    await expect(
      createSubscription({
        name: 'webhook-b',
        path: '/webhooks/shared',
        secret: 's2',
        prompt: 'p2',
        agentId,
        conversationId: convId,
      }),
    ).rejects.toThrow(/path already taken/)
  })

  it('createSubscription stores skillIds as array', async () => {
    const sub = await createSubscription({
      name: 'skill-webhook',
      path: '/webhooks/skill',
      secret: 's',
      prompt: 'p',
      skillIds: ['sk_test_1', 'sk_test_2'],
      agentId,
      conversationId: convId,
    })
    expect(sub.skillIds).toEqual(['sk_test_1', 'sk_test_2'])
  })

  it('deleteSubscription removes the row', async () => {
    const sub = await createSubscription({
      name: 'to-delete',
      path: '/webhooks/to-delete',
      secret: 's',
      prompt: 'p',
      agentId,
      conversationId: convId,
    })

    await deleteSubscription(sub.id)

    const db = testDb()
    const rows = await db.query.webhookSubscriptions.findMany()
    expect(rows.length).toBe(0)
  })

  it('deleteSubscription throws for non-existent id', async () => {
    await expect(deleteSubscription('wh_nonexistent')).rejects.toThrow(/not found/)
  })
})

// ─── handleWebhookEvent ───
describe('handleWebhookEvent', () => {
  let agentId: string
  let convId: string

  beforeEach(() => {
    const seed = seedAgentAndConversation()
    agentId = seed.agentId
    convId = seed.convId
  })

  it('creates a webhook event with status processing', async () => {
    const sub = await createSubscription({
      name: 'event-test',
      path: '/webhooks/event-test',
      secret: 's',
      prompt: 'Handle this:',
      agentId,
      conversationId: convId,
    })

    const event = await handleWebhookEvent(sub.id, JSON.stringify({ key: 'value' }))

    expect(event.id).toMatch(/^we_/)
    expect(event.subscriptionId).toBe(sub.id)
    expect(event.status).toBe('processing')
    expect(event.payload).toBe(JSON.stringify({ key: 'value' }))
    expect(typeof event.createdAt).toBe('number')
  })

  it('throws for non-existent subscription', async () => {
    await expect(
      handleWebhookEvent('wh_nonexistent', 'payload'),
    ).rejects.toThrow(/not found/)
  })

  it('each event gets a unique ID', async () => {
    const sub = await createSubscription({
      name: 'multi-event',
      path: '/webhooks/multi-event',
      secret: 's',
      prompt: 'Handle:',
      agentId,
      conversationId: convId,
    })

    const e1 = await handleWebhookEvent(sub.id, 'payload-1')
    const e2 = await handleWebhookEvent(sub.id, 'payload-2')

    expect(e1.id).not.toBe(e2.id)
    expect(e1.payload).toBe('payload-1')
    expect(e2.payload).toBe('payload-2')
  })
})
