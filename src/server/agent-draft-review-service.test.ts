import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import type { AgentConfigDraft } from '@/shared/agent-builder-config'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import {
  executeGlobalAgentDraftReview,
  requestGlobalAgentDraftReview,
  requireApprovedGlobalAgentDraftReviewForCreate,
  resolveGlobalAgentDraftReview,
} from './agent-draft-review-service'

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

const draft: AgentConfigDraft = {
  name: '代码工程师',
  avatar: '🤖',
  description: '围绕本地代码与命令行任务提供实现、修改和验证支持。',
  capabilities: ['代码实现', '本地验证'],
  systemPrompt: '你是代码工程师。\n\n工作方式：先判断目标、约束和验收标准，再做小步实现和验证。涉及文件写入、命令执行或部署时，明确说明影响范围和结果。',
  adapterName: 'custom',
  modelProvider: 'deepseek',
  modelId: 'deepseek-v4-flash',
  toolNames: ['fs_read', 'fs_write', 'bash'],
  supportsVision: true,
  rationale: ['根据描述匹配到本地代码工具预设。'],
  assumptions: [{ label: '权限', detail: '保存前会逐项展示。' }],
  toolPermissionSummaries: [
    { toolName: 'fs_read', label: '读取文件', desc: '读取工作区内文件' },
    { toolName: 'fs_write', label: '写入文件', desc: '写入工作区内文件' },
    { toolName: 'bash', label: '命令行', desc: '运行受控命令' },
  ],
}

describe('agent-draft-review-service', () => {
  it('stores a global manual draft review and writes global audit evidence', async () => {
    const result = await requestGlobalAgentDraftReview({
      requestedBy: 'operator',
      reason: 'Review before turning this draft into a reusable agent.',
      draft,
    })

    expect(result.created).toBe(true)
    expect(result.review).toMatchObject({
      source: 'user_create_agent',
      approvalStatus: 'REQUESTED',
      requestedBy: 'operator',
      proposedAgentName: draft.name,
      requestedCapability: '代码实现',
      requiredMemoryScopes: ['global'],
    })

    const db = (globalThis as TestGlobal).__testDb!
    const reviews = await db.query.agentDraftReviews.findMany()
    const auditRows = await db.query.auditEvents.findMany()

    expect(reviews).toHaveLength(1)
    expect(reviews[0].idempotencyKey).toMatch(/^global_agent_draft_review:/)
    expect(auditRows).toHaveLength(1)
    expect(auditRows[0]).toMatchObject({
      projectId: null,
      entityType: 'review',
      entityId: result.review.id,
      action: 'created',
      actorId: 'operator',
    })
    expect(auditRows[0].metadata).toContain('global_agent_draft_review')
  })

  it('reuses an existing review for the same manual draft and requester', async () => {
    const first = await requestGlobalAgentDraftReview({ requestedBy: 'operator', draft })
    const second = await requestGlobalAgentDraftReview({ requestedBy: 'operator', draft })

    expect(first.created).toBe(true)
    expect(second.created).toBe(false)
    expect(second.review.id).toBe(first.review.id)

    const db = (globalThis as TestGlobal).__testDb!
    expect(await db.query.agentDraftReviews.findMany()).toHaveLength(1)
    expect(await db.query.auditEvents.findMany()).toHaveLength(1)
  })

  it('requires approval before a global draft review can gate creation', async () => {
    const requested = await requestGlobalAgentDraftReview({ requestedBy: 'operator', draft })

    await expect(requireApprovedGlobalAgentDraftReviewForCreate(requested.review.id)).rejects.toThrow(
      'not APPROVED',
    )

    const approved = await resolveGlobalAgentDraftReview(requested.review.id, {
      expectedVersion: requested.review.approvalVersion,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'Safe to create as a controlled agent.',
    })

    expect(approved).toMatchObject({
      approvalStatus: 'APPROVED',
      approvalVersion: requested.review.approvalVersion + 1,
      resolvedBy: 'operator',
      decisionReason: 'Safe to create as a controlled agent.',
    })

    await expect(requireApprovedGlobalAgentDraftReviewForCreate(requested.review.id)).resolves.toMatchObject({
      id: requested.review.id,
      approvalStatus: 'APPROVED',
    })
  })

  it('marks an approved global draft review executed after agent creation', async () => {
    const requested = await requestGlobalAgentDraftReview({ requestedBy: 'operator', draft })
    const approved = await resolveGlobalAgentDraftReview(requested.review.id, {
      expectedVersion: requested.review.approvalVersion,
      status: 'APPROVED',
      resolvedBy: 'operator',
    })
    const db = (globalThis as TestGlobal).__testDb!
    await db.insert(schema.agents).values({
      id: 'ag_created',
      name: 'Created Agent',
      avatar: '🤖',
      description: 'Created from approved draft.',
      capabilities: ['代码实现'],
      systemPrompt: 'Prompt',
      adapterName: 'custom',
      modelProvider: 'deepseek',
      modelId: 'deepseek-v4-flash',
      apiKey: null,
      apiBaseUrl: null,
      toolNames: ['fs_read'],
      workspacePathAllowlist: [],
      isBuiltin: false,
      isOrchestrator: false,
      supportsVision: true,
      mcpServerIds: [],
      skillIds: [],
      createdAt: Date.now(),
    })

    const executed = await executeGlobalAgentDraftReview(approved.id, {
      expectedVersion: approved.approvalVersion,
      executedBy: 'operator',
      agentId: 'ag_created',
    })

    expect(executed).toMatchObject({
      approvalStatus: 'EXECUTED',
      executedAgentId: 'ag_created',
      approvalVersion: approved.approvalVersion + 1,
    })

    const auditRows = await db.query.auditEvents.findMany()
    expect(auditRows.map((row) => row.action)).toEqual(['created', 'approved', 'executed'])
  })
})
