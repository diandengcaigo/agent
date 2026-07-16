import { eq } from 'drizzle-orm'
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

// Mock agent-runner to prevent actual run spawn
vi.mock('@/server/agent-runner', () => ({
  AgentRunner: {
    run: vi.fn(() => ({
      runId: 'run_review_001',
      promise: Promise.resolve({ outputMessageIds: [] }),
    })),
  },
}))

// Mock skill-service to return empty skills
vi.mock('@/server/skill-service', () => ({
  matchSkillsForAgent: vi.fn(() => Promise.resolve([])),
  renderSkillsForPrompt: vi.fn(() => ''),
}))

import {
  assignReviewer,
  createReviewCycle,
  executeReview,
  resolveReview,
  triggerAutoReview,
} from './review-service'

function parseAuditMetadata(metadata: string | null): Record<string, unknown> {
  return metadata ? (JSON.parse(metadata) as Record<string, unknown>) : {}
}

function seedAgentAndConversation(overrides: { agentId?: string; convId?: string } = {}) {
  const now = Date.now()
  const agentId = overrides.agentId ?? 'ag_review_target'
  const convId = overrides.convId ?? 'conv_review_001'
  const sqlite = sqliteMem

  // Seed reviewee agent
  sqlite.prepare(
    `INSERT INTO agents (id, name, avatar, description, capabilities, system_prompt, adapter_name, tool_names, workspace_path_allowlist, is_builtin, is_orchestrator, supports_vision, mcp_server_ids, skill_ids, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(agentId, 'Reviewee Agent', '🤖', 'Agent to review', '[]', 'You are an agent', 'custom', '[]', '[]', 0, 0, 0, '[]', '[]', now)

  // Seed reviewer agent (ag_reviewer)
  try {
    sqlite.prepare(
      `INSERT INTO agents (id, name, avatar, description, capabilities, system_prompt, adapter_name, tool_names, workspace_path_allowlist, is_builtin, is_orchestrator, supports_vision, mcp_server_ids, skill_ids, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run('ag_reviewer', 'Reviewer Agent', '🔍', 'Code reviewer', '[]', 'You are a code reviewer', 'custom', '[]', '[]', 1, 0, 0, '[]', '[]', now)
  } catch {
    // ag_reviewer may already exist from bootstrap seed
  }

  // Seed conversation
  sqlite.prepare(
    `INSERT INTO conversations (id, title, mode, agent_ids, pinned_message_ids, bookmarked_message_ids, archived, fs_write_approval_mode, auto_retro_enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(convId, 'Review Test Conversation', 'single', JSON.stringify([agentId]), '[]', '[]', 0, 'review', 1, now, now)

  return { agentId, convId }
}

function seedMessage(convId: string, role: string, agentId: string | null, content: string) {
  const now = Date.now()
  const msgId = `msg_${Math.random().toString(36).slice(2, 10)}`
  sqliteMem.prepare(
    `INSERT INTO messages (id, conversation_id, role, agent_id, parts, status, mentioned_agent_ids, parent_message_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(msgId, convId, role, agentId, JSON.stringify([{ type: 'text', content }]), 'complete', '[]', null, now)
  return msgId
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

describe('review-service', () => {
  describe('createReviewCycle', () => {
    let agentId: string
    let convId: string

    beforeEach(() => {
      const seed = seedAgentAndConversation()
      agentId = seed.agentId
      convId = seed.convId
    })

    it('creates a review cycle with pending status', async () => {
      const cycle = await createReviewCycle({
        revieweeAgentId: agentId,
        conversationId: convId,
        trigger: 'manual',
        reviewPrompt: 'Please review the code changes',
      })

      expect(cycle.id).toMatch(/^rc_/)
      expect(cycle.revieweeAgentId).toBe(agentId)
      expect(cycle.conversationId).toBe(convId)
      expect(cycle.status).toBe('pending')
      expect(cycle.trigger).toBe('manual')
      expect(cycle.reviewPrompt).toBe('Please review the code changes')
      expect(cycle.reviewerAgentId).toBeNull()
      expect(cycle.feedback).toBeNull()
      expect(typeof cycle.createdAt).toBe('number')

      const auditRows = await testDb().query.auditEvents.findMany()
      expect(auditRows).toHaveLength(1)
      expect(auditRows[0].entityType).toBe('control_plane')
      expect(auditRows[0].action).toBe('created')
      expect(parseAuditMetadata(auditRows[0].metadata).resourceType).toBe('review-cycle')
    })

    it('creates a review_cycles row in the database', async () => {
      await createReviewCycle({
        revieweeAgentId: agentId,
        conversationId: convId,
      })

      const db = testDb()
      const rows = await db.query.reviewCycles.findMany()
      expect(rows.length).toBe(1)
      expect(rows[0].status).toBe('pending')
    })

    it('throws if conversation does not exist', async () => {
      await expect(
        createReviewCycle({
          revieweeAgentId: agentId,
          conversationId: 'conv_nonexistent',
        }),
      ).rejects.toThrow(/Conversation not found/)
    })

    it('throws if reviewee agent does not exist', async () => {
      await expect(
        createReviewCycle({
          revieweeAgentId: 'ag_nonexistent',
          conversationId: convId,
        }),
      ).rejects.toThrow(/Agent not found/)
    })

    it('defaults trigger to manual', async () => {
      const cycle = await createReviewCycle({
        revieweeAgentId: agentId,
        conversationId: convId,
      })
      expect(cycle.trigger).toBe('manual')
    })
  })

  describe('assignReviewer', () => {
    let agentId: string
    let convId: string

    beforeEach(() => {
      const seed = seedAgentAndConversation()
      agentId = seed.agentId
      convId = seed.convId
    })

    it('assigns the default reviewer agent', async () => {
      const cycle = await createReviewCycle({
        revieweeAgentId: agentId,
        conversationId: convId,
      })

      const assigned = await assignReviewer(cycle.id)
      expect(assigned.reviewerAgentId).toBe('ag_reviewer')
      expect(assigned.status).toBe('pending')
    })

    it('assigns a specific reviewer agent', async () => {
      const cycle = await createReviewCycle({
        revieweeAgentId: agentId,
        conversationId: convId,
      })

      const assigned = await assignReviewer(cycle.id, agentId)
      expect(assigned.reviewerAgentId).toBe(agentId)

      const auditRows = await testDb().query.auditEvents.findMany()
      const assignmentEvent = auditRows.find((row) => row.action === 'updated' && row.entityId === cycle.id)
      expect(assignmentEvent).toBeTruthy()
      expect(parseAuditMetadata(assignmentEvent!.metadata).changeSummary).toEqual({
        reviewerAgentId: { before: null, after: agentId },
      })
    })

    it('throws if review cycle does not exist', async () => {
      await expect(assignReviewer('rc_nonexistent')).rejects.toThrow(/not found/)
    })

    it('throws if assigned reviewer agent does not exist', async () => {
      const cycle = await createReviewCycle({
        revieweeAgentId: agentId,
        conversationId: convId,
      })

      await expect(assignReviewer(cycle.id, 'ag_nonexistent')).rejects.toThrow(/Reviewer agent not found/)
    })
  })

  describe('executeReview', () => {
    let agentId: string
    let convId: string

    beforeEach(() => {
      const seed = seedAgentAndConversation()
      agentId = seed.agentId
      convId = seed.convId
    })

    it('transitions status to in_progress', async () => {
      const cycle = await createReviewCycle({
        revieweeAgentId: agentId,
        conversationId: convId,
      })

      const executed = await executeReview(cycle.id)
      expect(executed.status).toBe('in_progress')
      expect(executed.reviewerAgentId).toBe('ag_reviewer')
    })

    it('auto-assigns reviewer when not set', async () => {
      const cycle = await createReviewCycle({
        revieweeAgentId: agentId,
        conversationId: convId,
      })

      const executed = await executeReview(cycle.id)
      expect(executed.reviewerAgentId).toBe('ag_reviewer')
    })

    it('throws if cycle is not pending', async () => {
      const cycle = await createReviewCycle({
        revieweeAgentId: agentId,
        conversationId: convId,
      })

      await executeReview(cycle.id)

      // Second execute should fail
      await expect(executeReview(cycle.id)).rejects.toThrow(/not pending/)
    })

    it('throws if cycle does not exist', async () => {
      await expect(executeReview('rc_nonexistent')).rejects.toThrow(/not found/)
    })
  })

  describe('resolveReview', () => {
    let agentId: string
    let convId: string

    beforeEach(() => {
      const seed = seedAgentAndConversation()
      agentId = seed.agentId
      convId = seed.convId
    })

    it('approves a completed review (status unchanged from completed)', async () => {
      const cycle = await createReviewCycle({
        revieweeAgentId: agentId,
        conversationId: convId,
      })

      await executeReview(cycle.id)

      // Manually set status to completed since the async run won't complete
      const db = testDb()
      await db.update(schema.reviewCycles)
        .set({ status: 'completed', feedback: 'Looks good!', completedAt: Date.now() })
        .where(eq(schema.reviewCycles.id, cycle.id))

      const resolved = await resolveReview(cycle.id, 'approved')
      expect(resolved.status).toBe('completed')
    })

    it('rejects a completed review', async () => {
      const cycle = await createReviewCycle({
        revieweeAgentId: agentId,
        conversationId: convId,
      })

      await executeReview(cycle.id)

      const db = testDb()
      await db.update(schema.reviewCycles)
        .set({ status: 'completed', feedback: 'Needs work.', completedAt: Date.now() })
        .where(eq(schema.reviewCycles.id, cycle.id))

      const resolved = await resolveReview(cycle.id, 'rejected')
      expect(resolved.status).toBe('rejected')
    })

    it('throws if cycle is not completed', async () => {
      const cycle = await createReviewCycle({
        revieweeAgentId: agentId,
        conversationId: convId,
      })

      await expect(resolveReview(cycle.id, 'approved')).rejects.toThrow(/must be completed/)
    })

    it('throws if cycle does not exist', async () => {
      await expect(resolveReview('rc_nonexistent', 'approved')).rejects.toThrow(/not found/)
    })
  })

  describe('triggerAutoReview', () => {
    let agentId: string
    let convId: string

    beforeEach(() => {
      const seed = seedAgentAndConversation()
      agentId = seed.agentId
      convId = seed.convId
    })

    it('returns null when no code keywords are detected', async () => {
      seedMessage(convId, 'user', null, 'Hello, can you help me with something?')
      seedMessage(convId, 'agent', agentId, 'Sure, what do you need?')

      const result = await triggerAutoReview(convId)
      expect(result).toBeNull()
    })

    it('triggers auto review when code keywords are present', async () => {
      seedMessage(convId, 'user', null, 'Please implement a new API endpoint for user authentication')
      seedMessage(convId, 'agent', agentId, 'I will create the endpoint and route')

      const result = await triggerAutoReview(convId)
      expect(result).not.toBeNull()
      expect(result!.trigger).toBe('auto')
      expect(result!.status).toBe('pending')
      expect(result!.revieweeAgentId).toBeTruthy()
    })

    it('detects Chinese code keywords', async () => {
      seedMessage(convId, 'user', null, '请实现一个新功能来修复这个接口问题')
      seedMessage(convId, 'agent', agentId, '好的，我来修改代码')

      const result = await triggerAutoReview(convId)
      expect(result).not.toBeNull()
    })

    it('uses provided reviewee agent id when given', async () => {
      // Create a second agent
      const now = Date.now()
      sqliteMem.prepare(
        `INSERT INTO agents (id, name, avatar, description, capabilities, system_prompt, adapter_name, tool_names, workspace_path_allowlist, is_builtin, is_orchestrator, supports_vision, mcp_server_ids, skill_ids, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run('ag_second', 'Second Agent', '🤖', 'Second agent', '[]', 'You are agent 2', 'custom', '[]', '[]', 0, 0, 0, '[]', '[]', now)

      seedMessage(convId, 'user', null, 'implement the function')
      seedMessage(convId, 'agent', agentId, 'Working on it')

      const result = await triggerAutoReview(convId, 'ag_second')
      expect(result).not.toBeNull()
      expect(result!.revieweeAgentId).toBe('ag_second')
    })
  })
})
