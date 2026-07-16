/**
 * Review Service — L3 Application Service for agent code review cycles.
 *
 * Handles review cycle CRUD, auto/manual review triggering, reviewer
 * assignment, and AgentRunner-based review execution with feedback storage.
 */
import { asc, desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ReviewCycleRow } from '@/db/schema'
import { recordAuditEventOn } from '@/server/audit-service'
import { newReviewCycleId } from '@/server/ids'
import { matchSkillsForAgent, renderSkillsForPrompt } from '@/server/skill-service'
import {
  buildControlPlaneAuditMetadata,
  summarizeChangedFields,
} from '@/server/control-plane-audit'

export class ReviewServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'REVIEW_CONVERSATION_NOT_FOUND'
      | 'REVIEW_AGENT_NOT_FOUND'
      | 'REVIEW_CYCLE_NOT_FOUND'
      | 'REVIEW_REVIEWER_AGENT_NOT_FOUND'
      | 'REVIEW_CYCLE_UPDATE_MISSING_ROW'
      | 'REVIEW_CYCLE_NOT_PENDING'
      | 'REVIEW_CYCLE_RESOLVE_INVALID_STATUS',
  ) {
    super(message)
    this.name = 'ReviewServiceError'
  }
}

// ─── Helpers ──────────────────────────────────────────────────

/** Default Reviewer agent ID — matches the builtin ag_reviewer agent. */
const DEFAULT_REVIEWER_AGENT_ID = 'ag_reviewer'

/** Code-related keywords for auto-review triggering. */
const CODE_KEYWORDS = [
  'code', 'component', 'refactor', 'bug', 'fix', 'implement',
  'function', 'api', 'endpoint', 'route', 'page', 'feature',
  'module', 'class', 'hook', 'test', 'build', 'deploy',
  '代码', '组件', '重构', '实现', '修复', '接口', '功能',
]

function isCodeRelated(text: string): boolean {
  const lower = text.toLowerCase()
  return CODE_KEYWORDS.some((kw) => lower.includes(kw))
}

function newTriggerMessageId() {
  return `msg_${Math.random().toString(36).slice(2, 10)}`
}

// ─── CRUD ─────────────────────────────────────────────────────

export interface CreateReviewCycleArgs {
  revieweeAgentId: string
  conversationId: string
  trigger?: 'auto' | 'manual'
  reviewPrompt?: string
}

export async function createReviewCycle(
  args: CreateReviewCycleArgs,
): Promise<ReviewCycleRow> {
  const now = Date.now()
  const id = newReviewCycleId()
  return db.transaction((tx) => {
    // Verify conversation exists
    const conv = tx.select().from(schema.conversations).where(eq(schema.conversations.id, args.conversationId)).get()
    if (!conv) {
      throw new ReviewServiceError(
        `Conversation not found: ${args.conversationId}`,
        'REVIEW_CONVERSATION_NOT_FOUND',
      )
    }

    // Verify reviewee agent exists
    const reviewee = tx.select().from(schema.agents).where(eq(schema.agents.id, args.revieweeAgentId)).get()
    if (!reviewee) {
      throw new ReviewServiceError(
        `Agent not found: ${args.revieweeAgentId}`,
        'REVIEW_AGENT_NOT_FOUND',
      )
    }

    const row = {
      id,
      conversationId: args.conversationId,
      reviewerAgentId: null,
      revieweeAgentId: args.revieweeAgentId,
      trigger: args.trigger ?? 'manual',
      status: 'pending' as const,
      reviewPrompt: args.reviewPrompt ?? null,
      feedback: null,
      strengths: null,
      improvements: null,
      createdAt: now,
      completedAt: null,
    }

    tx.insert(schema.reviewCycles).values(row).run()
    const inserted = tx.select().from(schema.reviewCycles).where(eq(schema.reviewCycles.id, id)).get()
    if (!inserted) {
      throw new ReviewServiceError(
        'Create succeeded but row missing',
        'REVIEW_CYCLE_UPDATE_MISSING_ROW',
      )
    }

    recordAuditEventOn(tx, {
      entityType: 'control_plane',
      entityId: inserted.id,
      action: 'created',
      actorId: null,
      metadata: buildControlPlaneAuditMetadata({
        resourceType: 'review-cycle',
        resourceId: inserted.id,
        actorType: inserted.trigger === 'auto' ? 'system' : 'user',
        result: 'success',
        changeSummary: {
          conversationId: inserted.conversationId,
          revieweeAgentId: inserted.revieweeAgentId,
          reviewerAgentId: inserted.reviewerAgentId,
          trigger: inserted.trigger,
          status: inserted.status,
        },
      }),
    })

    return inserted
  })
}

// ─── Assign reviewer ──────────────────────────────────────────

export async function assignReviewer(
  cycleId: string,
  reviewerId?: string,
): Promise<ReviewCycleRow> {
  const resolvedReviewerId = reviewerId ?? DEFAULT_REVIEWER_AGENT_ID
  return db.transaction((tx) => {
    const cycle = tx.select().from(schema.reviewCycles).where(eq(schema.reviewCycles.id, cycleId)).get()
    if (!cycle) {
      throw new ReviewServiceError(`Review cycle not found: ${cycleId}`, 'REVIEW_CYCLE_NOT_FOUND')
    }

    // Verify reviewer agent exists
    const reviewer = tx.select().from(schema.agents).where(eq(schema.agents.id, resolvedReviewerId)).get()
    if (!reviewer) {
      throw new ReviewServiceError(
        `Reviewer agent not found: ${resolvedReviewerId}`,
        'REVIEW_REVIEWER_AGENT_NOT_FOUND',
      )
    }

    tx
      .update(schema.reviewCycles)
      .set({ reviewerAgentId: resolvedReviewerId })
      .where(eq(schema.reviewCycles.id, cycleId))
      .run()

    const updated = tx.select().from(schema.reviewCycles).where(eq(schema.reviewCycles.id, cycleId)).get()
    if (!updated) {
      throw new ReviewServiceError(
        'Assign succeeded but row missing',
        'REVIEW_CYCLE_UPDATE_MISSING_ROW',
      )
    }

    recordAuditEventOn(tx, {
      entityType: 'control_plane',
      entityId: updated.id,
      action: 'updated',
      actorId: null,
      metadata: buildControlPlaneAuditMetadata({
        resourceType: 'review-cycle',
        resourceId: updated.id,
        actorType: 'user',
        result: 'success',
        changeSummary: summarizeChangedFields(
          { reviewerAgentId: cycle.reviewerAgentId },
          { reviewerAgentId: updated.reviewerAgentId },
          ['reviewerAgentId'],
        ),
      }),
    })

    return updated
  })
}

// ─── Execute review ───────────────────────────────────────────

export async function executeReview(cycleId: string): Promise<ReviewCycleRow> {
  const { cycle, reviewPrompt, reviewerAgentId } = db.transaction((tx) => {
    const current = tx.select().from(schema.reviewCycles).where(eq(schema.reviewCycles.id, cycleId)).get()
    if (!current) {
      throw new ReviewServiceError(`Review cycle not found: ${cycleId}`, 'REVIEW_CYCLE_NOT_FOUND')
    }

    if (current.status !== 'pending') {
      throw new ReviewServiceError(
        `Review cycle is not pending (status: ${current.status})`,
        'REVIEW_CYCLE_NOT_PENDING',
      )
    }

    let resolvedCycle = current
    if (!resolvedCycle.reviewerAgentId) {
      tx
        .update(schema.reviewCycles)
        .set({ reviewerAgentId: DEFAULT_REVIEWER_AGENT_ID })
        .where(eq(schema.reviewCycles.id, cycleId))
        .run()
      resolvedCycle = {
        ...resolvedCycle,
        reviewerAgentId: DEFAULT_REVIEWER_AGENT_ID,
      }
    }

    const resolvedReviewerId = resolvedCycle.reviewerAgentId ?? DEFAULT_REVIEWER_AGENT_ID

    // Verify reviewer exists
    const reviewer = tx.select().from(schema.agents).where(eq(schema.agents.id, resolvedReviewerId)).get()
    if (!reviewer) {
      throw new ReviewServiceError(
        `Reviewer agent not found: ${resolvedReviewerId}`,
        'REVIEW_REVIEWER_AGENT_NOT_FOUND',
      )
    }

    tx
      .update(schema.reviewCycles)
      .set({ status: 'in_progress' })
      .where(eq(schema.reviewCycles.id, cycleId))
      .run()

    // Build review prompt — use override if set, otherwise build default
    const reviewee = tx.select().from(schema.agents).where(eq(schema.agents.id, resolvedCycle.revieweeAgentId)).get()

    const revieweeName = reviewee?.name ?? resolvedCycle.revieweeAgentId
    const reviewPrompt =
      resolvedCycle.reviewPrompt ??
      `Review the recent work done by agent "${revieweeName}" in this conversation. Evaluate code quality, correctness, and completeness. Provide structured feedback with strengths and areas for improvement.`

    return {
      cycle: resolvedCycle,
      reviewerAgentId: resolvedReviewerId,
      reviewPrompt,
    }
  })

  // Resolve skills for reviewer agent
  const matchedSkills = await matchSkillsForAgent(reviewerAgentId, reviewPrompt)
  const skillsBlock = matchedSkills.length > 0 ? renderSkillsForPrompt(matchedSkills) : ''
  const composedPrompt = skillsBlock
    ? `${skillsBlock}\n\n${reviewPrompt}`
    : reviewPrompt

  const now = Date.now()
  const messageId = newTriggerMessageId()

  // Create a trigger message in the conversation
  await db.insert(schema.messages).values({
    id: messageId,
    conversationId: cycle.conversationId,
    role: 'user',
    parts: [{ type: 'text', content: composedPrompt }],
    status: 'complete',
    mentionedAgentIds: [reviewerAgentId],
    parentMessageId: null,
    createdAt: now,
  })

  // Update conversation timestamp
  await db
    .update(schema.conversations)
    .set({ updatedAt: now })
    .where(eq(schema.conversations.id, cycle.conversationId))

  // Spawn agent run
  const { AgentRunner } = await import('@/server/agent-runner')
  const { promise: runPromise } = AgentRunner.run({
    agentId: reviewerAgentId,
    conversationId: cycle.conversationId,
    triggerMessageId: messageId,
    overridePrompt: composedPrompt,
  })

  db.transaction((tx) => {
    const updated = tx.select().from(schema.reviewCycles).where(eq(schema.reviewCycles.id, cycleId)).get()
    if (!updated) {
      throw new ReviewServiceError(
        'Execute succeeded but row missing',
        'REVIEW_CYCLE_UPDATE_MISSING_ROW',
      )
    }

    recordAuditEventOn(tx, {
      entityType: 'control_plane',
      entityId: updated.id,
      action: 'executed',
      actorId: null,
      metadata: buildControlPlaneAuditMetadata({
        resourceType: 'review-cycle',
        resourceId: updated.id,
        actorType: 'user',
        result: 'success',
        changeSummary: {
          status: 'in_progress',
          reviewerAgentId,
          messageId,
          conversationId: updated.conversationId,
        },
      }),
    })
  })

  // Track run completion async — update cycle on success/failure
  runPromise
    .then(async (result) => {
      // Extract the last agent message as feedback
      const agentMessages = result.outputMessageIds
      let feedback = ''
      if (agentMessages.length > 0) {
        const lastMsg = await db.query.messages.findFirst({
          where: eq(schema.messages.id, agentMessages[agentMessages.length - 1]),
        })
        if (lastMsg) {
          const textParts = lastMsg.parts.filter((p) => p.type === 'text')
          feedback = textParts.map((p) => p.content).join('\n')
        }
      }

      await db
        .update(schema.reviewCycles)
        .set({
          status: 'completed',
          feedback: feedback || 'Review completed (no text output)',
          completedAt: Date.now(),
        })
        .where(eq(schema.reviewCycles.id, cycleId))
    })
    .catch(async (err) => {
      console.warn(
        `[review-service] review run failed for cycle ${cycleId}:`,
        err instanceof Error ? err.message : String(err),
      )
      await db
        .update(schema.reviewCycles)
        .set({
          status: 'completed',
          feedback: `Review failed: ${err instanceof Error ? err.message : String(err)}`,
          completedAt: Date.now(),
        })
        .where(eq(schema.reviewCycles.id, cycleId))
    })

  const updated = await db.query.reviewCycles.findFirst({
    where: eq(schema.reviewCycles.id, cycleId),
  })
  if (!updated) {
    throw new ReviewServiceError(
      'Execute succeeded but row missing',
      'REVIEW_CYCLE_UPDATE_MISSING_ROW',
    )
  }
  return updated
}

// ─── Auto-review trigger ──────────────────────────────────────

/**
 * Auto-trigger a review after run completion for code-related tasks.
 * Called by agent-runner after a run completes successfully.
 */
export async function triggerAutoReview(
  conversationId: string,
  revieweeAgentId?: string,
): Promise<ReviewCycleRow | null> {
  // Check the conversation's recent messages for code-related content
  const recentMessages = await db.query.messages.findMany({
    where: eq(schema.messages.conversationId, conversationId),
    orderBy: [desc(schema.messages.createdAt)],
    limit: 10,
  })

  const recentText = recentMessages
    .flatMap((m) => m.parts)
    .filter((p) => p.type === 'text')
    .map((p) => p.content)
    .join(' ')

  if (!isCodeRelated(recentText)) {
    return null // Not code-related, skip auto-review
  }

  // Determine reviewee: use provided agent or the last agent message's agent
  let resolvedRevieweeId = revieweeAgentId
  if (!resolvedRevieweeId) {
    const lastAgentMessage = recentMessages.find(
      (m) => m.role === 'agent' && m.agentId,
    )
    resolvedRevieweeId = lastAgentMessage?.agentId ?? undefined
  }

  if (!resolvedRevieweeId) {
    // Fallback: look up agents in the conversation
    const conv = await db.query.conversations.findFirst({
      where: eq(schema.conversations.id, conversationId),
    })
    if (conv && conv.agentIds.length > 0) {
      // Pick the last non-orchestrator agent
      const agents = await db.query.agents.findMany({
        where: eq(schema.agents.id, conv.agentIds[0]),
      })
      resolvedRevieweeId = agents.length > 0 ? agents[0].id : conv.agentIds[0]
    }
  }

  if (!resolvedRevieweeId) return null

  // Create the review cycle and auto-execute
  const cycle = await createReviewCycle({
    revieweeAgentId: resolvedRevieweeId,
    conversationId,
    trigger: 'auto',
  })

  // Fire-and-forget: assign + execute
  assignReviewer(cycle.id).then((assigned) =>
    executeReview(assigned.id).catch((err) => {
      console.warn(
        `[review-service] auto-review execution failed for ${assigned.id}:`,
        err instanceof Error ? err.message : String(err),
      )
    }),
  )

  return cycle
}

// ─── Queries ──────────────────────────────────────────────────

export async function getReviewCycle(id: string): Promise<ReviewCycleRow> {
  const cycle = await db.query.reviewCycles.findFirst({
    where: eq(schema.reviewCycles.id, id),
  })
  if (!cycle) {
    throw new ReviewServiceError(`Review cycle not found: ${id}`, 'REVIEW_CYCLE_NOT_FOUND')
  }
  return cycle
}

export async function getPendingReviews(): Promise<ReviewCycleRow[]> {
  return db.query.reviewCycles.findMany({
    where: eq(schema.reviewCycles.status, 'pending'),
    orderBy: [asc(schema.reviewCycles.createdAt)],
  })
}

export async function getCompletedReviews(): Promise<ReviewCycleRow[]> {
  return db.query.reviewCycles.findMany({
    where: eq(schema.reviewCycles.status, 'completed'),
    orderBy: [desc(schema.reviewCycles.completedAt)],
  })
}

export async function listReviewCycles(): Promise<ReviewCycleRow[]> {
  return db.query.reviewCycles.findMany({
    orderBy: [desc(schema.reviewCycles.createdAt)],
  })
}

// ─── Resolve ──────────────────────────────────────────────────

export async function resolveReview(
  cycleId: string,
  resolution: 'approved' | 'rejected',
): Promise<ReviewCycleRow> {
  return db.transaction((tx) => {
    const cycle = tx.select().from(schema.reviewCycles).where(eq(schema.reviewCycles.id, cycleId)).get()
    if (!cycle) {
      throw new ReviewServiceError(`Review cycle not found: ${cycleId}`, 'REVIEW_CYCLE_NOT_FOUND')
    }

    if (cycle.status !== 'completed') {
      throw new ReviewServiceError(
        `Review cycle must be completed to resolve (status: ${cycle.status})`,
        'REVIEW_CYCLE_RESOLVE_INVALID_STATUS',
      )
    }

    // If it was completed and now rejected, change to rejected
    if (resolution === 'rejected') {
      tx
        .update(schema.reviewCycles)
        .set({ status: 'rejected', completedAt: Date.now() })
        .where(eq(schema.reviewCycles.id, cycleId))
        .run()
    }

    const updated = tx.select().from(schema.reviewCycles).where(eq(schema.reviewCycles.id, cycleId)).get()
    if (!updated) {
      throw new ReviewServiceError(
        'Resolve succeeded but row missing',
        'REVIEW_CYCLE_UPDATE_MISSING_ROW',
      )
    }

    recordAuditEventOn(tx, {
      entityType: 'control_plane',
      entityId: updated.id,
      action: 'updated',
      actorId: null,
      metadata: buildControlPlaneAuditMetadata({
        resourceType: 'review-cycle',
        resourceId: updated.id,
        actorType: 'user',
        result: 'success',
        changeSummary: summarizeChangedFields(
          { status: cycle.status },
          { status: updated.status },
          ['status'],
        ),
      }),
    })

    return updated
  })
}
