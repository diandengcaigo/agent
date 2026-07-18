import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => {
  class ProjectReviewServiceError extends Error {
    constructor(
      message: string,
      public readonly code: 'REVIEW_NOT_FOUND' | 'REVIEW_INVALID_INPUT',
    ) {
      super(message)
    }
  }
  return {
    ProjectReviewServiceError,
    resolveProjectReview: vi.fn(),
  }
})

vi.mock('@/server/project-review-service', () => service)

import { ApiErrorEnvelopeSchema, ReviewQueueItemSchema } from '@/shared/roadmap-domain-contracts'

import { POST } from './route'

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/projects/prj_1/review-queue/rr_1/resolve', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

describe('/api/projects/[id]/review-queue/[reviewId]/resolve', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('resolves a review with a contracted queue item', async () => {
    service.resolveProjectReview.mockResolvedValue({
      id: 'rr_1',
      projectId: 'prj_1',
      taskId: 'ptsk_1',
      taskTitle: 'Review task',
      taskStatus: 'REVIEW_REQUIRED',
      status: 'approved',
      risk: 'low',
      changedFiles: [],
      diffSummary: null,
      riskNotes: null,
      testResultArtifactId: null,
      artifactIds: [],
      pendingApprovalIds: [],
      evidence: [],
      createdAt: 1,
      decidedAt: 2,
      decidedBy: 'operator',
    })

    const response = await POST(
      jsonRequest({ decision: 'approved', reviewerId: 'operator', comments: 'ok' }),
      { params: Promise.resolve({ id: 'prj_1', reviewId: 'rr_1' }) },
    )

    expect(response.status).toBe(200)
    expect(service.resolveProjectReview).toHaveBeenCalledWith('prj_1', 'rr_1', {
      decision: 'approved',
      reviewerId: 'operator',
      comments: 'ok',
    })
    const body = await response.json()
    expect(ReviewQueueItemSchema.parse(body.reviewQueueItem)).toMatchObject({
      id: 'rr_1',
      status: 'approved',
      decidedBy: 'operator',
    })
  })

  it('returns validation envelope for invalid body', async () => {
    const response = await POST(jsonRequest({ decision: 'invalid', reviewerId: '' }), {
      params: Promise.resolve({ id: 'prj_1', reviewId: 'rr_1' }),
    })

    expect(response.status).toBe(400)
    expect(service.resolveProjectReview).not.toHaveBeenCalled()
    expect(ApiErrorEnvelopeSchema.parse(await response.json()).error.code).toBe('VALIDATION_ERROR')
  })

  it('maps missing reviews to not found envelope', async () => {
    service.resolveProjectReview.mockRejectedValue(
      new service.ProjectReviewServiceError('Review not found', 'REVIEW_NOT_FOUND'),
    )

    const response = await POST(jsonRequest({ decision: 'approved', reviewerId: 'operator' }), {
      params: Promise.resolve({ id: 'prj_1', reviewId: 'rr_missing' }),
    })

    expect(response.status).toBe(404)
    expect(ApiErrorEnvelopeSchema.parse(await response.json()).error).toMatchObject({
      code: 'NOT_FOUND',
      message: 'Review not found',
    })
  })
})
