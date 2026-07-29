import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const reviewService = vi.hoisted(() => {
  class AgentDraftReviewServiceError extends Error {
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

  return {
    AgentDraftReviewServiceError,
    resolveGlobalAgentDraftReview: vi.fn(),
  }
})

vi.mock('@/server/agent-draft-review-service', () => reviewService)

import { POST } from './route'

function postRequest(body: unknown) {
  return new Request('http://localhost/api/agents/draft/reviews/agdrv_1/resolve', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/agents/draft/reviews/[id]/resolve', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('approves a global agent draft review', async () => {
    reviewService.resolveGlobalAgentDraftReview.mockResolvedValueOnce({
      id: 'agdrv_1',
      source: 'user_create_agent',
      approvalStatus: 'APPROVED',
      approvalVersion: 2,
      requestedBy: 'operator',
      reason: null,
      resolvedBy: 'operator',
      decisionReason: 'ok',
      executedAgentId: null,
      proposedAgentName: 'Code Reviewer',
      requestedCapability: 'review',
      roleBoundary: 'desc',
      requiredTools: ['fs_read'],
      requiredMemoryScopes: ['global'],
      fitScore: 80,
      fitBand: 'ready',
      fitReasons: ['bounded'],
      requestedAt: 1,
      resolvedAt: 2,
    })

    const response = await POST(
      postRequest({ expectedVersion: 1, status: 'APPROVED', resolvedBy: 'operator', decisionReason: 'ok' }),
      { params: Promise.resolve({ id: 'agdrv_1' }) },
    )
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.review.approvalStatus).toBe('APPROVED')
    expect(reviewService.resolveGlobalAgentDraftReview).toHaveBeenCalledWith('agdrv_1', {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'operator',
      decisionReason: 'ok',
    })
  })

  it('returns 409 for version conflicts', async () => {
    reviewService.resolveGlobalAgentDraftReview.mockRejectedValueOnce(
      new reviewService.AgentDraftReviewServiceError(
        'AGENT_DRAFT_REVIEW_VERSION_CONFLICT',
        'AGENT_DRAFT_REVIEW_VERSION_CONFLICT',
      ),
    )

    const response = await POST(
      postRequest({ expectedVersion: 1, status: 'APPROVED', resolvedBy: 'operator' }),
      { params: Promise.resolve({ id: 'agdrv_1' }) },
    )

    expect(response.status).toBe(409)
  })
})
