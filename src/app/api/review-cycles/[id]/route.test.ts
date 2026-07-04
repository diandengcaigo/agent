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
  assignReviewer: vi.fn(),
  executeReview: vi.fn(),
  getReviewCycle: vi.fn(),
}))

vi.mock('@/server/review-service', () => service)

import { GET, POST } from './route'

describe('/api/review-cycles/:id', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 404 when the cycle is missing on GET', async () => {
    service.getReviewCycle.mockRejectedValueOnce(
      new service.ReviewServiceError('Review cycle not found: rc_missing', 'REVIEW_CYCLE_NOT_FOUND'),
    )

    const response = await GET(
      new Request('http://localhost/api/review-cycles/rc_missing', { method: 'GET' }) as unknown as NextRequest,
      { params: Promise.resolve({ id: 'rc_missing' }) },
    )

    expect(response.status).toBe(404)
  })

  it('returns 409 when execution is blocked by state', async () => {
    service.assignReviewer.mockRejectedValueOnce(
      new service.ReviewServiceError('Review cycle is not pending (status: completed)', 'REVIEW_CYCLE_NOT_PENDING'),
    )

    const response = await POST(
      new Request('http://localhost/api/review-cycles/rc_1', { method: 'POST' }) as unknown as NextRequest,
      { params: Promise.resolve({ id: 'rc_1' }) },
    )

    expect(response.status).toBe(409)
  })

  it('returns 500 for unexpected execution failures', async () => {
    service.assignReviewer.mockRejectedValueOnce(new Error('db offline'))

    const response = await POST(
      new Request('http://localhost/api/review-cycles/rc_1', { method: 'POST' }) as unknown as NextRequest,
      { params: Promise.resolve({ id: 'rc_1' }) },
    )

    expect(response.status).toBe(500)
  })
})
