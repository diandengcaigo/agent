import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'
import { createCustomAgent } from '@/server/agent-service'
import { createProject } from '@/server/project-service'
import { AgentDraftRecordSchema, CapabilityCardSchema } from '@/shared/roadmap-domain-contracts'

let sqliteMem: Database.Database
type TestGlobal = typeof globalThis & { __testDb?: BetterSQLite3Database<typeof schema> }

vi.mock('@/db/client', () => ({
  get db() {
    return (globalThis as TestGlobal).__testDb
  },
  schema,
}))

import {
  getProjectCapabilityIndex,
  listProjectAgentGaps,
  proposeProjectAgentGapDraft,
  requestProjectAgentGapReview,
} from './project-capability-service'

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

describe('project-capability-service', () => {
  it('projects existing draft and registered tools into capability cards', async () => {
    const project = await createProject({ name: 'WP4', goal: 'Index reusable capabilities' })

    const index = await getProjectCapabilityIndex(project.id)

    expect(index.sourceSummary.draftCount).toBe(1)
    expect(index.sourceSummary.gapCount).toBeGreaterThanOrEqual(0)
    expect(index.sourceSummary.toolCount).toBeGreaterThan(5)
    expect(index.cards.map((card) => CapabilityCardSchema.parse(card))).toHaveLength(index.cards.length)
    expect(index.cards.some((card) => card.id.startsWith('agent-draft:'))).toBe(true)
    expect(index.cards.some((card) => card.id === 'tool:fs_read')).toBe(true)
  })

  it('lists queue-gap drafts for uncovered ready tasks', async () => {
    const project = await createProject({ name: 'P3', goal: 'Build a project API and verify it' })
    const db = (globalThis as TestGlobal).__testDb!
    await db.insert(schema.projectTasks).values({
      id: 'task_gap_1',
      projectId: project.id,
      title: 'Build project API route',
      description: 'Implement server route and command-line validation.',
      status: 'READY',
      kind: 'implementation',
      assigneeAgentId: null,
      role: 'developer',
      acceptanceCriteria: JSON.stringify(['route works']),
      expectedArtifacts: JSON.stringify([]),
      leaseOwner: null,
      leaseExpiresAt: null,
      version: 1,
      createdAt: 1,
      updatedAt: 2,
      completedAt: null,
    }).run()

    const gaps = await listProjectAgentGaps(project.id)

    expect(gaps.map((gap) => AgentDraftRecordSchema.parse(gap))).toHaveLength(1)
    expect(gaps[0]).toMatchObject({
      id: 'agent-gap:task_gap_1',
      source: 'queue_gap',
      approvalState: 'needs_user_approval',
      reviewApprovalId: null,
      reviewApprovalStatus: null,
    })
    expect(['review', 'ready']).toContain(gaps[0].fitBand)
    expect(gaps[0].fitScore).toBeGreaterThanOrEqual(60)
    expect(gaps[0].fitReasons.length).toBeGreaterThan(0)
  })

  it('suppresses queue-gap drafts when an existing agent already covers the task', async () => {
    const project = await createProject({ name: 'Covered', goal: 'Implement project API work' })
    const db = (globalThis as TestGlobal).__testDb!
    await db.insert(schema.projectTasks).values({
      id: 'task_gap_covered',
      projectId: project.id,
      title: 'Build project API route',
      description: 'Implement server route and command-line validation.',
      status: 'READY',
      kind: 'implementation',
      assigneeAgentId: null,
      role: 'developer',
      acceptanceCriteria: JSON.stringify(['route works']),
      expectedArtifacts: JSON.stringify([]),
      leaseOwner: null,
      leaseExpiresAt: null,
      version: 1,
      createdAt: 1,
      updatedAt: 2,
      completedAt: null,
    }).run()

    await createCustomAgent({
      name: 'API 工程师',
      description: 'Covers implementation work.',
      capabilities: ['代码实现', '本地验证'],
      systemPrompt: 'Implement bounded API work.',
      modelProvider: 'deepseek',
      modelId: 'deepseek-v4-flash',
      toolNames: ['fs_read'],
      supportsVision: false,
    })

    const gaps = await listProjectAgentGaps(project.id)

    expect(gaps).toHaveLength(0)
  })

  it('returns a reviewed proposal draft without creating an agent', async () => {
    const project = await createProject({ name: 'Proposal', goal: 'Build a project API and verify it' })
    const db = (globalThis as TestGlobal).__testDb!
    await db.insert(schema.projectTasks).values({
      id: 'task_gap_2',
      projectId: project.id,
      title: 'Build project API route',
      description: 'Implement server route and command-line validation.',
      status: 'READY',
      kind: 'implementation',
      assigneeAgentId: null,
      role: 'developer',
      acceptanceCriteria: JSON.stringify(['route works']),
      expectedArtifacts: JSON.stringify([]),
      leaseOwner: null,
      leaseExpiresAt: null,
      version: 1,
      createdAt: 1,
      updatedAt: 2,
      completedAt: null,
    }).run()

    const [gap] = await listProjectAgentGaps(project.id)
    const beforeAgents = await db.query.agents.findMany()

    const proposal = await proposeProjectAgentGapDraft(project.id, gap)
    const afterAgents = await db.query.agents.findMany()

    expect(AgentDraftRecordSchema.parse(proposal)).toMatchObject({
      id: gap.id,
      approvalState: 'draft',
      proposedAgentName: gap.proposedAgentName,
    })
    expect(afterAgents).toHaveLength(beforeAgents.length)
  })

  it('requests a human review approval for a reviewed queue-gap draft', async () => {
    const project = await createProject({ name: 'Review gate', goal: 'Build a project API and verify it' })
    const db = (globalThis as TestGlobal).__testDb!
    await db.insert(schema.projectTasks).values({
      id: 'task_gap_review',
      projectId: project.id,
      title: 'Build project API route',
      description: 'Implement server route and command-line validation.',
      status: 'READY',
      kind: 'implementation',
      assigneeAgentId: null,
      role: 'developer',
      acceptanceCriteria: JSON.stringify(['route works']),
      expectedArtifacts: JSON.stringify([]),
      leaseOwner: null,
      leaseExpiresAt: null,
      version: 1,
      createdAt: 1,
      updatedAt: 2,
      completedAt: null,
    }).run()

    const [gap] = await listProjectAgentGaps(project.id)
    const proposal = await proposeProjectAgentGapDraft(project.id, gap)

    const result = await requestProjectAgentGapReview({
      projectId: project.id,
      requestedBy: 'operator',
      proposal,
      reason: 'Need human review before creating a real agent.',
    })

    expect(result.created).toBe(true)
    expect(result.review).toMatchObject({
      projectId: project.id,
      agentGapId: proposal.id,
      approvalStatus: 'REQUESTED',
      requestedBy: 'operator',
    })

    const refreshed = await listProjectAgentGaps(project.id)
    expect(refreshed[0]).toMatchObject({
      reviewApprovalId: result.review.approvalId,
      reviewApprovalStatus: 'REQUESTED',
      approvalState: 'needs_user_approval',
    })
  })

  it('marks underspecified queue gaps as blocked', async () => {
    const project = await createProject({ name: 'Blocked proposal', goal: 'Need some help' })
    const db = (globalThis as TestGlobal).__testDb!
    await db.insert(schema.projectTasks).values({
      id: 'task_gap_blocked',
      projectId: project.id,
      title: 'Check something',
      description: 'tiny',
      status: 'READY',
      kind: 'implementation',
      assigneeAgentId: null,
      role: 'developer',
      acceptanceCriteria: JSON.stringify(['works']),
      expectedArtifacts: JSON.stringify([]),
      leaseOwner: null,
      leaseExpiresAt: null,
      version: 1,
      createdAt: 1,
      updatedAt: 2,
      completedAt: null,
    }).run()

    const [gap] = await listProjectAgentGaps(project.id)

    expect(gap.fitBand).toBe('blocked')
    expect(gap.fitScore).toBeLessThan(60)
  })
})
