import { describe, expect, it, vi } from 'vitest'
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
  resolveReview: vi.fn(),
}))

vi.mock('@/server/review-service', () => service)

import { POST } from './route'

describe('/api/review-cycles/:id/resolve', () => {
  it('returns 404 when the cycle is missing', async () => {
    service.resolveReview.mockRejectedValueOnce(
      new service.ReviewServiceError('Review cycle not found: rc_missing', 'REVIEW_CYCLE_NOT_FOUND'),
    )

    const response = await POST(
      new Request('http://localhost/api/review-cycles/rc_missing/resolve', {
        method: 'POST',
        body: JSON.stringify({ resolution: 'approved' }),
        headers: { 'content-type': 'application/json' },
      }) as unknown as NextRequest,
      { params: Promise.resolve({ id: 'rc_missing' }) },
    )

    expect(response.status).toBe(404)
  })

  it('returns 409 when the cycle is not completed', async () => {
    service.resolveReview.mockRejectedValueOnce(
      new service.ReviewServiceError('Review cycle must be completed to resolve (status: pending)', 'REVIEW_CYCLE_RESOLVE_INVALID_STATUS'),
    )

    const response = await POST(
      new Request('http://localhost/api/review-cycles/rc_1/resolve', {
        method: 'POST',
        body: JSON.stringify({ resolution: 'approved' }),
        headers: { 'content-type': 'application/json' },
      }) as unknown as NextRequest,
      { params: Promise.resolve({ id: 'rc_1' }) },
    )

    expect(response.status).toBe(409)
  })
})
