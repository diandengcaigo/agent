import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ContextSummaryRow, MessageRow } from '@/db/schema'
import { estimateTokens } from '@/shared/model-registry'

export interface ConversationContextSnapshotMessage {
  id: string
  role: MessageRow['role']
  agentId: string | null
  createdAt: number
}

export interface ConversationContextSnapshot {
  conversationId: string
  conversationTitle: string
  totalMessages: number
  recentMessages: ConversationContextSnapshotMessage[]
  pinnedMessageIds: string[]
  latestSummary: {
    id: string
    createdAt: number
    coveredUntilCreatedAt: number
    coveredUntilMessageId: string
    summary: string
  } | null
  tokenEstimate: number
  status: 'READY' | 'COMPACT_NEEDED'
  compactableMessageCount: number
  mergeCandidateCount: number
}

export interface ConversationContextCompactionPlan {
  conversationId: string
  generatedAt: number
  action: 'compact' | 'continue'
  reason: string
  nextStep: string
  snapshot: ConversationContextSnapshot
  candidateMessageIds: string[]
  candidateCount: number
  pinnedMessageIds: string[]
  coverage: {
    coveredUntilMessageId: string | null
    coveredUntilCreatedAt: number | null
  }
  mergeStrategy: {
    mode: 'single_summary' | 'batched'
    batchSize: number
    parallelBatches: number
  }
}

export async function getConversationContextSnapshot(conversationId: string): Promise<ConversationContextSnapshot> {
  const conversation = await db.query.conversations.findFirst({
    where: eq(schema.conversations.id, conversationId),
  })
  if (!conversation) {
    throw new Error(`Conversation not found: ${conversationId}`)
  }

  const [messages, latestSummary] = await Promise.all([
    db.query.messages.findMany({
      where: eq(schema.messages.conversationId, conversationId),
      orderBy: [desc(schema.messages.createdAt)],
    }),
    db.query.contextSummaries.findFirst({
      where: eq(schema.contextSummaries.conversationId, conversationId),
      orderBy: [desc(schema.contextSummaries.createdAt)],
    }).then((row) => row ?? null),
  ])

  const recentMessages = messages.slice(0, 12).map((message) => ({
    id: message.id,
    role: message.role,
    agentId: message.agentId,
    createdAt: message.createdAt,
  }))
  const totalMessages = messages.length
  const compactableMessages = latestSummary
    ? messages.filter((message) => message.createdAt > latestSummary.coveredUntilCreatedAt)
    : messages
  const mergeCandidateCount = compactableMessages.filter((message) => message.role !== 'system').length
  const tokenEstimate = estimateSnapshotTokens(messages, latestSummary)

  return {
    conversationId,
    conversationTitle: conversation.title,
    totalMessages,
    recentMessages,
    pinnedMessageIds: conversation.pinnedMessageIds ?? [],
    latestSummary: latestSummary
      ? {
          id: latestSummary.id,
          createdAt: latestSummary.createdAt,
          coveredUntilCreatedAt: latestSummary.coveredUntilCreatedAt,
          coveredUntilMessageId: latestSummary.coveredUntilMessageId,
          summary: latestSummary.summary,
        }
      : null,
    tokenEstimate,
    status: tokenEstimate > 6000 || mergeCandidateCount > 12 ? 'COMPACT_NEEDED' : 'READY',
    compactableMessageCount: compactableMessages.length,
    mergeCandidateCount,
  }
}

export async function listConversationContextSnapshots(conversationId: string): Promise<ConversationContextSnapshot[]> {
  return [await getConversationContextSnapshot(conversationId)]
}

export async function previewConversationContextMerge(conversationId: string): Promise<{
  conversationId: string
  latestSummary: ContextSummaryRow | null
  candidateMessageIds: string[]
  candidateCount: number
}> {
  const snapshot = await getConversationContextSnapshot(conversationId)
  const messages = await db.query.messages.findMany({
    where: eq(schema.messages.conversationId, conversationId),
    orderBy: [desc(schema.messages.createdAt)],
  })
  const candidateMessageIds = snapshot.latestSummary
    ? messages
        .filter((message) => message.createdAt > snapshot.latestSummary!.coveredUntilCreatedAt)
        .map((message) => message.id)
    : messages.map((message) => message.id)

  const latestSummaryRow = snapshot.latestSummary
    ? await db.query.contextSummaries.findFirst({
        where: eq(schema.contextSummaries.id, snapshot.latestSummary.id),
      })
    : null

  return {
    conversationId,
    latestSummary: latestSummaryRow ?? null,
    candidateMessageIds,
    candidateCount: candidateMessageIds.length,
  }
}

export async function buildConversationContextCompactionPlan(
  conversationId: string,
): Promise<ConversationContextCompactionPlan> {
  const snapshot = await getConversationContextSnapshot(conversationId)
  const messages = await db.query.messages.findMany({
    where: eq(schema.messages.conversationId, conversationId),
    orderBy: [desc(schema.messages.createdAt)],
  })
  const candidateMessageIds = snapshot.latestSummary
    ? messages
        .filter((message) => message.createdAt > snapshot.latestSummary!.coveredUntilCreatedAt)
        .map((message) => message.id)
    : messages.map((message) => message.id)
  const candidateCount = candidateMessageIds.length
  const batchSize = 12
  const parallelBatches = Math.max(1, Math.ceil(candidateCount / batchSize))

  return {
    conversationId,
    generatedAt: Date.now(),
    action: snapshot.status === 'COMPACT_NEEDED' ? 'compact' : 'continue',
    reason:
      snapshot.status === 'COMPACT_NEEDED'
        ? `Conversation has ${snapshot.mergeCandidateCount} merge candidate(s) or an estimated token load of ${snapshot.tokenEstimate}.`
        : 'Conversation is within the current context budget.',
    nextStep:
      snapshot.status === 'COMPACT_NEEDED'
        ? 'Run context compaction or reduce the active conversation window before the next model turn.'
        : 'Keep working and refresh the summary only after the conversation grows materially.',
    snapshot,
    candidateMessageIds,
    candidateCount,
    pinnedMessageIds: snapshot.pinnedMessageIds,
    coverage: snapshot.latestSummary
      ? {
          coveredUntilMessageId: snapshot.latestSummary.coveredUntilMessageId,
          coveredUntilCreatedAt: snapshot.latestSummary.coveredUntilCreatedAt,
        }
      : {
          coveredUntilMessageId: null,
          coveredUntilCreatedAt: null,
        },
    mergeStrategy: {
      mode: candidateCount > batchSize ? 'batched' : 'single_summary',
      batchSize,
      parallelBatches,
    },
  }
}

function estimateSnapshotTokens(messages: MessageRow[], latestSummary: ContextSummaryRow | null): number {
  let total = latestSummary ? estimateTokens(latestSummary.summary) : 0
  for (const message of messages) {
    total += estimateTokens(message.parts.map((part) => ('content' in part ? part.content : '')).join('\n'))
  }
  return total
}
