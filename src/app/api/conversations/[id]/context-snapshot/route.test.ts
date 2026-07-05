import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getConversationContextSnapshot: vi.fn(),
  previewConversationContextMerge: vi.fn(),
  buildConversationContextCompactionPlan: vi.fn(),
}))

vi.mock('@/server/context-broker-service', () => service)

import { GET } from './route'

describe('/api/conversations/[id]/context-snapshot', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns snapshot and merge preview', async () => {
    service.getConversationContextSnapshot.mockResolvedValue({
      conversationId: 'conv_1',
      conversationTitle: 'Snapshot',
      totalMessages: 2,
      recentMessages: [],
      pinnedMessageIds: [],
      latestSummary: null,
      tokenEstimate: 0,
      status: 'READY',
      compactableMessageCount: 0,
      mergeCandidateCount: 0,
    })
    service.previewConversationContextMerge.mockResolvedValue({ conversationId: 'conv_1', candidateMessageIds: [], candidateCount: 0 })
    service.buildConversationContextCompactionPlan.mockResolvedValue({
      conversationId: 'conv_1',
      generatedAt: 123,
      action: 'continue',
      reason: 'Conversation is within the current context budget.',
      nextStep: 'Keep working and refresh the summary only after the conversation grows materially.',
      snapshot: {
        conversationId: 'conv_1',
        conversationTitle: 'Snapshot',
        totalMessages: 2,
        recentMessages: [],
        pinnedMessageIds: [],
        latestSummary: null,
        tokenEstimate: 0,
        status: 'READY',
        compactableMessageCount: 0,
        mergeCandidateCount: 0,
      },
      candidateMessageIds: [],
      candidateCount: 0,
      pinnedMessageIds: [],
      coverage: { coveredUntilMessageId: null, coveredUntilCreatedAt: null },
      mergeStrategy: {
        mode: 'single_summary',
        batchSize: 12,
        parallelBatches: 1,
      },
    })

    const response = await GET(new Request('http://localhost/api/conversations/conv_1/context-snapshot'), {
      params: Promise.resolve({ id: 'conv_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      snapshot: {
        conversationId: 'conv_1',
        conversationTitle: 'Snapshot',
        totalMessages: 2,
        recentMessages: [],
        pinnedMessageIds: [],
        latestSummary: null,
        tokenEstimate: 0,
        status: 'READY',
        compactableMessageCount: 0,
        mergeCandidateCount: 0,
      },
      mergePreview: { conversationId: 'conv_1', candidateMessageIds: [], candidateCount: 0 },
      compactionPlan: {
        conversationId: 'conv_1',
        generatedAt: 123,
        action: 'continue',
        reason: 'Conversation is within the current context budget.',
        nextStep: 'Keep working and refresh the summary only after the conversation grows materially.',
        snapshot: {
          conversationId: 'conv_1',
          conversationTitle: 'Snapshot',
          totalMessages: 2,
          recentMessages: [],
          pinnedMessageIds: [],
          latestSummary: null,
          tokenEstimate: 0,
          status: 'READY',
          compactableMessageCount: 0,
          mergeCandidateCount: 0,
        },
        candidateMessageIds: [],
        candidateCount: 0,
        pinnedMessageIds: [],
        coverage: { coveredUntilMessageId: null, coveredUntilCreatedAt: null },
        mergeStrategy: {
          mode: 'single_summary',
          batchSize: 12,
          parallelBatches: 1,
        },
      },
    })
  })
})
