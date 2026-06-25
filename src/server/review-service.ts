/**
 * Review Service — L3 Application Service for agent code review cycles.
 *
 * Handles review cycle CRUD, auto/manual review triggering, reviewer
 * assignment, and AgentRunner-based review execution with feedback storage.
 */
import { and, asc, desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ReviewCycleRow } from '@/db/schema'
import { newReviewCycleId } from '@/server/ids'
import { matchSkillsForAgent, renderSkillsForPrompt } from '@/server/skill-service'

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

  // Verify conversation exists
  const conv = await db.query.conversations.findFirst({
    where: eq(schema.conversations.id, args.conversationId),
  })
  if (!conv) throw new Error(`Conversation not found: ${args.conversationId}`)

  // Verify reviewee agent exists
  const reviewee = await db.query.agents.findFirst({
    where: eq(schema.agents.id, args.revieweeAgentId),
  })
  if (!reviewee) throw new Error(`Agent not found: ${args.revieweeAgentId}`)

  const id = newReviewCycleId()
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

  await db.insert(schema.reviewCycles).values(row)
  return row as unknown as ReviewCycleRow
}

// ─── Assign reviewer ──────────────────────────────────────────

export async function assignReviewer(
  cycleId: string,
  reviewerId?: string,
): Promise<ReviewCycleRow> {
  const cycle = await db.query.reviewCycles.findFirst({
    where: eq(schema.reviewCycles.id, cycleId),
  })
  if (!cycle) throw new Error(`Review cycle not found: ${cycleId}`)

  const resolvedReviewerId = reviewerId ?? DEFAULT_REVIEWER_AGENT_ID

  // Verify reviewer agent exists
  const reviewer = await db.query.agents.findFirst({
    where: eq(schema.agents.id, resolvedReviewerId),
  })
  if (!reviewer) throw new Error(`Reviewer agent not found: ${resolvedReviewerId}`)

  await db
    .update(schema.reviewCycles)
    .set({ reviewerAgentId: resolvedReviewerId })
    .where(eq(schema.reviewCycles.id, cycleId))

  const updated = await db.query.reviewCycles.findFirst({
    where: eq(schema.reviewCycles.id, cycleId),
  })
  if (!updated) throw new Error('Assign succeeded but row missing')
  return updated
}

// ─── Execute review ───────────────────────────────────────────

export async function executeReview(cycleId: string): Promise<ReviewCycleRow> {
  const cycle = await db.query.reviewCycles.findFirst({
    where: eq(schema.reviewCycles.id, cycleId),
  })
  if (!cycle) throw new Error(`Review cycle not found: ${cycleId}`)

  if (cycle.status !== 'pending') {
    throw new Error(`Review cycle is not pending (status: ${cycle.status})`)
  }

  // Auto-assign reviewer if not set
  if (!cycle.reviewerAgentId) {
    cycle.reviewerAgentId = DEFAULT_REVIEWER_AGENT_ID
    await db
      .update(schema.reviewCycles)
      .set({ reviewerAgentId: DEFAULT_REVIEWER_AGENT_ID })
      .where(eq(schema.reviewCycles.id, cycleId))
  }

  // Verify reviewer exists
  const reviewer = await db.query.agents.findFirst({
    where: eq(schema.agents.id, cycle.reviewerAgentId),
  })
  if (!reviewer) {
    throw new Error(`Reviewer agent not found: ${cycle.reviewerAgentId}`)
  }

  // Mark as in_progress
  await db
    .update(schema.reviewCycles)
    .set({ status: 'in_progress' })
    .where(eq(schema.reviewCycles.id, cycleId))

  // Build review prompt — use override if set, otherwise build default
  const reviewee = await db.query.agents.findFirst({
    where: eq(schema.agents.id, cycle.revieweeAgentId),
  })

  const revieweeName = reviewee?.name ?? cycle.revieweeAgentId
  const reviewPrompt =
    cycle.reviewPrompt ??
    `Review the recent work done by agent "${revieweeName}" in this conversation. Evaluate code quality, correctness, and completeness. Provide structured feedback with strengths and areas for improvement.`

  // Resolve skills for reviewer agent
  const skillIds = matchSkillsForAgent(cycle.reviewerAgentId)
  const skillsBlock = skillIds.length > 0 ? renderSkillsForPrompt(skillIds) : ''

  const finalPrompt = skillsBlock
    ? `${skillsBlock}\n\n${reviewPrompt}`
    : reviewPrompt

  const now = Date.now()
  const messageId = newTriggerMessageId()

  // Create a trigger message in the conversation
  await db.insert(schema.messages).values({
    id: messageId,
    conversationId: cycle.conversationId,
    role: 'user',
    parts: [{ type: 'text', content: finalPrompt }],
    status: 'complete',
    mentionedAgentIds: [cycle.reviewerAgentId],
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
  const { runId, promise: runPromise } = AgentRunner.run({
    agentId: cycle.reviewerAgentId,
    conversationId: cycle.conversationId,
    triggerMessageId: messageId,
    overridePrompt: finalPrompt,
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
          const textParts = lastMsg.parts.filter((p: { type: string }) => p.type === 'text')
          feedback = textParts.map((p: { content: string }) => p.content).join('\n')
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
  if (!updated) throw new Error('Execute succeeded but row missing')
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
    .filter((p: { type: string }) => p.type === 'text')
    .map((p: { content: string }) => p.content)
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
  if (!cycle) throw new Error(`Review cycle not found: ${id}`)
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
  const cycle = await db.query.reviewCycles.findFirst({
    where: eq(schema.reviewCycles.id, cycleId),
  })
  if (!cycle) throw new Error(`Review cycle not found: ${cycleId}`)

  if (cycle.status !== 'completed') {
    throw new Error(
      `Review cycle must be completed to resolve (status: ${cycle.status})`,
    )
  }

  const newStatus = resolution === 'approved' ? 'completed' : 'rejected'
  // If it was completed and now rejected, change to rejected
  if (resolution === 'rejected') {
    await db
      .update(schema.reviewCycles)
      .set({ status: 'rejected', completedAt: Date.now() })
      .where(eq(schema.reviewCycles.id, cycleId))
  }

  const updated = await db.query.reviewCycles.findFirst({
    where: eq(schema.reviewCycles.id, cycleId),
  })
  if (!updated) throw new Error('Resolve succeeded but row missing')
  return updated
}
