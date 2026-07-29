import { createHash } from 'node:crypto'

import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { AgentDraftReviewRow } from '@/db/schema'
import { AgentConfigDraftSchema } from '@/server/agent-draft-schema'
import { recordAuditEvent } from '@/server/audit-service'
import { newAgentDraftReviewId } from '@/server/ids'
import type { AgentConfigDraft } from '@/shared/agent-builder-config'
import {
  GlobalAgentDraftReviewRecordSchema,
  type GlobalAgentDraftReviewRecord,
} from '@/shared/roadmap-domain-contracts'

export class AgentDraftReviewServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'AGENT_DRAFT_REVIEW_NOT_FOUND'
      | 'AGENT_DRAFT_REVIEW_VERSION_CONFLICT'
      | 'AGENT_DRAFT_REVIEW_INVALID_INPUT'
      | 'AGENT_DRAFT_REVIEW_NOT_APPROVED',
  ) {
    super(message)
    this.name = 'AgentDraftReviewServiceError'
  }
}

export interface RequestGlobalAgentDraftReviewInput {
  requestedBy: string
  draft: AgentConfigDraft
  reason?: string | null
}

export interface ResolveGlobalAgentDraftReviewInput {
  expectedVersion: number
  status: 'APPROVED' | 'REJECTED' | 'CANCELLED'
  resolvedBy: string
  decisionReason?: string | null
}

export interface ExecuteGlobalAgentDraftReviewInput {
  expectedVersion: number
  executedBy: string
  agentId: string
}

export interface ListGlobalAgentDraftReviewsInput {
  limit?: number
  status?: GlobalAgentDraftReviewRecord['approvalStatus']
}

export async function requestGlobalAgentDraftReview(
  input: RequestGlobalAgentDraftReviewInput,
): Promise<{ review: GlobalAgentDraftReviewRecord; created: boolean }> {
  const requestedBy = input.requestedBy.trim()
  if (!requestedBy) {
    throw new AgentDraftReviewServiceError('requestedBy is required', 'AGENT_DRAFT_REVIEW_INVALID_INPUT')
  }

  const draft = AgentConfigDraftSchema.parse(input.draft)
  const reason = input.reason?.trim() || null
  const fit = scoreGlobalAgentDraft(draft)
  const idempotencyKey = buildGlobalDraftReviewIdempotencyKey({ requestedBy, draft, reason })

  const existing = await db.query.agentDraftReviews.findFirst({
    where: eq(schema.agentDraftReviews.idempotencyKey, idempotencyKey),
  })
  if (existing) {
    return { review: toGlobalAgentDraftReviewRecord(existing), created: false }
  }

  const now = Date.now()
  const id = newAgentDraftReviewId()
  await db.insert(schema.agentDraftReviews)
    .values({
      id,
      source: 'user_create_agent',
      status: 'REQUESTED',
      riskLevel: draftRequiresHighRiskReview(draft) ? 'high' : 'medium',
      requestedBy,
      reason,
      draft,
      fitScore: fit.score,
      fitBand: fit.band,
      fitReasons: fit.reasons,
      idempotencyKey,
      version: 1,
      createdAt: now,
      resolvedAt: null,
    })
    .run()

  await recordAuditEvent({
    projectId: null,
    entityType: 'review',
    entityId: id,
    action: 'created',
    actorId: requestedBy,
    metadata: {
      kind: 'global_agent_draft_review',
      draftSource: 'user_create_agent',
      proposedAgentName: draft.name,
      requestedCapability: draft.capabilities[0] ?? '任务执行',
      fitScore: fit.score,
      fitBand: fit.band,
      reason,
    },
  })

  const inserted = await db.query.agentDraftReviews.findFirst({ where: eq(schema.agentDraftReviews.id, id) })
  if (!inserted) {
    throw new AgentDraftReviewServiceError('Agent draft review was not found after insert', 'AGENT_DRAFT_REVIEW_INVALID_INPUT')
  }

  return { review: toGlobalAgentDraftReviewRecord(inserted), created: true }
}

export async function listGlobalAgentDraftReviews(
  input: ListGlobalAgentDraftReviewsInput = {},
): Promise<GlobalAgentDraftReviewRecord[]> {
  const limit = Math.max(1, Math.min(100, Math.trunc(input.limit ?? 20)))
  const rows = await db.query.agentDraftReviews.findMany({
    where: input.status ? eq(schema.agentDraftReviews.status, input.status) : undefined,
    orderBy: [desc(schema.agentDraftReviews.createdAt)],
    limit,
  })
  return rows.map(toGlobalAgentDraftReviewRecord)
}

export async function resolveGlobalAgentDraftReview(
  id: string,
  input: ResolveGlobalAgentDraftReviewInput,
): Promise<GlobalAgentDraftReviewRecord> {
  const current = await requireGlobalAgentDraftReview(id)
  if (!Number.isInteger(input.expectedVersion) || input.expectedVersion !== current.version) {
    throw new AgentDraftReviewServiceError('AGENT_DRAFT_REVIEW_VERSION_CONFLICT', 'AGENT_DRAFT_REVIEW_VERSION_CONFLICT')
  }
  if (current.status !== 'REQUESTED') {
    throw new AgentDraftReviewServiceError('Only a REQUESTED global draft review can be resolved', 'AGENT_DRAFT_REVIEW_INVALID_INPUT')
  }
  const resolvedBy = input.resolvedBy.trim()
  if (!resolvedBy) {
    throw new AgentDraftReviewServiceError('resolvedBy is required', 'AGENT_DRAFT_REVIEW_INVALID_INPUT')
  }

  const decisionReason = input.decisionReason?.trim() || null
  await db.update(schema.agentDraftReviews)
    .set({
      status: input.status,
      resolvedBy,
      decisionReason,
      version: current.version + 1,
      resolvedAt: Date.now(),
    })
    .where(eq(schema.agentDraftReviews.id, id))

  await recordAuditEvent({
    projectId: null,
    entityType: 'review',
    entityId: id,
    action: input.status === 'APPROVED' ? 'approved' : input.status === 'REJECTED' ? 'rejected' : 'updated',
    actorId: resolvedBy,
    metadata: {
      kind: 'global_agent_draft_review',
      previousStatus: current.status,
      newStatus: input.status,
      decisionReason,
    },
  })

  return toGlobalAgentDraftReviewRecord(await requireGlobalAgentDraftReview(id))
}

export async function requireApprovedGlobalAgentDraftReviewForCreate(
  id: string,
): Promise<GlobalAgentDraftReviewRecord> {
  const review = await requireGlobalAgentDraftReview(id)
  if (review.status !== 'APPROVED') {
    throw new AgentDraftReviewServiceError(
      `Global agent draft review ${id} is ${review.status}, not APPROVED.`,
      'AGENT_DRAFT_REVIEW_NOT_APPROVED',
    )
  }
  return toGlobalAgentDraftReviewRecord(review)
}

export async function executeGlobalAgentDraftReview(
  id: string,
  input: ExecuteGlobalAgentDraftReviewInput,
): Promise<GlobalAgentDraftReviewRecord> {
  const current = await requireGlobalAgentDraftReview(id)
  if (!Number.isInteger(input.expectedVersion) || input.expectedVersion !== current.version) {
    throw new AgentDraftReviewServiceError('AGENT_DRAFT_REVIEW_VERSION_CONFLICT', 'AGENT_DRAFT_REVIEW_VERSION_CONFLICT')
  }
  if (current.status === 'EXECUTED') return toGlobalAgentDraftReviewRecord(current)
  if (current.status !== 'APPROVED') {
    throw new AgentDraftReviewServiceError(
      `Global agent draft review ${id} is ${current.status}, not APPROVED.`,
      'AGENT_DRAFT_REVIEW_NOT_APPROVED',
    )
  }
  const executedBy = input.executedBy.trim()
  const agentId = input.agentId.trim()
  if (!executedBy || !agentId) {
    throw new AgentDraftReviewServiceError('executedBy and agentId are required', 'AGENT_DRAFT_REVIEW_INVALID_INPUT')
  }

  await db.update(schema.agentDraftReviews)
    .set({
      status: 'EXECUTED',
      resolvedBy: executedBy,
      executedAgentId: agentId,
      version: current.version + 1,
      resolvedAt: Date.now(),
    })
    .where(eq(schema.agentDraftReviews.id, id))

  await recordAuditEvent({
    projectId: null,
    entityType: 'review',
    entityId: id,
    action: 'executed',
    actorId: executedBy,
    metadata: {
      kind: 'global_agent_draft_review',
      previousStatus: current.status,
      newStatus: 'EXECUTED',
      agentId,
    },
  })

  return toGlobalAgentDraftReviewRecord(await requireGlobalAgentDraftReview(id))
}

function toGlobalAgentDraftReviewRecord(row: AgentDraftReviewRow): GlobalAgentDraftReviewRecord {
  return GlobalAgentDraftReviewRecordSchema.parse({
    id: row.id,
    source: row.source,
    approvalStatus: row.status,
    approvalVersion: row.version,
    requestedBy: row.requestedBy,
    reason: row.reason,
    resolvedBy: row.resolvedBy,
    decisionReason: row.decisionReason,
    executedAgentId: row.executedAgentId,
    proposedAgentName: row.draft.name,
    requestedCapability: row.draft.capabilities[0] ?? '任务执行',
    roleBoundary: row.draft.description,
    requiredTools: row.draft.toolNames,
    requiredMemoryScopes: ['global'],
    fitScore: row.fitScore,
    fitBand: row.fitBand,
    fitReasons: row.fitReasons,
    requestedAt: row.createdAt,
    resolvedAt: row.resolvedAt,
  })
}

async function requireGlobalAgentDraftReview(id: string): Promise<AgentDraftReviewRow> {
  const review = await db.query.agentDraftReviews.findFirst({ where: eq(schema.agentDraftReviews.id, id) })
  if (!review) {
    throw new AgentDraftReviewServiceError(`Global agent draft review not found: ${id}`, 'AGENT_DRAFT_REVIEW_NOT_FOUND')
  }
  return review
}

function scoreGlobalAgentDraft(draft: AgentConfigDraft): { score: number; band: 'blocked' | 'review' | 'ready'; reasons: string[] } {
  let score = 55
  const reasons: string[] = []

  if (draft.capabilities.length > 0) {
    score += 15
    reasons.push(`Draft declares ${draft.capabilities.length} capability label(s).`)
  } else {
    score -= 20
    reasons.push('Draft does not declare any capability label.')
  }

  if (draft.toolNames.length > 0 && draft.toolNames.length <= 8) {
    score += 10
    reasons.push(`Tool scope is bounded at ${draft.toolNames.length} tool(s).`)
  } else if (draft.toolNames.length > 8) {
    score -= 15
    reasons.push(`Tool scope includes ${draft.toolNames.length} tools, so review must tighten permissions.`)
  } else {
    reasons.push('Draft relies on SDK/default runtime tools or no tool permissions.')
  }

  if (draft.rationale.length > 0) {
    score += 10
    reasons.push('Draft includes rationale for the generated configuration.')
  }

  if (draft.systemPrompt.length >= 160) {
    score += 10
    reasons.push('System prompt includes enough role and workflow detail for human review.')
  } else {
    score -= 15
    reasons.push('System prompt is short and needs review before this becomes a reusable agent.')
  }

  if (draftRequiresHighRiskReview(draft)) {
    score -= 5
    reasons.push('Draft can touch local files or commands, so it requires high-risk human review.')
  }

  const bounded = Math.max(0, Math.min(100, score))
  if (bounded < 60) return { score: bounded, band: 'blocked', reasons }
  if (bounded < 80) return { score: bounded, band: 'review', reasons }
  return { score: bounded, band: 'ready', reasons }
}

function draftRequiresHighRiskReview(draft: AgentConfigDraft): boolean {
  return draft.toolNames.some((tool) => tool === 'fs_write' || tool === 'bash')
}

function buildGlobalDraftReviewIdempotencyKey(input: {
  requestedBy: string
  draft: AgentConfigDraft
  reason: string | null
}): string {
  const payload = JSON.stringify({
    requestedBy: input.requestedBy,
    reason: input.reason,
    draft: {
      name: input.draft.name,
      description: input.draft.description,
      capabilities: input.draft.capabilities,
      systemPrompt: input.draft.systemPrompt,
      adapterName: input.draft.adapterName,
      modelProvider: input.draft.modelProvider ?? null,
      modelId: input.draft.modelId ?? null,
      toolNames: input.draft.toolNames,
      supportsVision: input.draft.supportsVision,
    },
  })
  return `global_agent_draft_review:${createHash('sha256').update(payload).digest('hex')}`
}
