import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => ({
  ReviewServiceError: class ReviewServiceError extends Error {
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
  },
  createReviewCycle: vi.fn(),
}))

vi.mock('@/server/review-service', () => service)

import { POST } from './route'

describe('/api/review-cycles', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 404 when the conversation is missing', async () => {
    service.createReviewCycle.mockRejectedValueOnce(
      new service.ReviewServiceError('Conversation not found: conv_missing', 'REVIEW_CONVERSATION_NOT_FOUND'),
    )

    const response = await POST(
      new Request('http://localhost/api/review-cycles', {
        method: 'POST',
        body: JSON.stringify({
          revieweeAgentId: 'ag_1',
          conversationId: 'conv_missing',
          trigger: 'manual',
        }),
        headers: { 'content-type': 'application/json' },
      }) as unknown as NextRequest,
    )

    expect(response.status).toBe(404)
  })

  it('returns 500 for unexpected creation failures', async () => {
    service.createReviewCycle.mockRejectedValueOnce(new Error('db offline'))

    const response = await POST(
      new Request('http://localhost/api/review-cycles', {
        method: 'POST',
        body: JSON.stringify({
          revieweeAgentId: 'ag_1',
          conversationId: 'conv_1',
          trigger: 'manual',
        }),
        headers: { 'content-type': 'application/json' },
      }) as unknown as NextRequest,
    )

    expect(response.status).toBe(500)
  })
})
