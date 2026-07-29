import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const reviewService = vi.hoisted(() => ({
  listGlobalAgentDraftReviews: vi.fn(),
  requestGlobalAgentDraftReview: vi.fn(),
  AgentDraftReviewServiceError: class AgentDraftReviewServiceError extends Error {
    constructor(
      message: string,
      public readonly code: string,
    ) {
      super(message)
      this.name = 'AgentDraftReviewServiceError'
    }
  },
}))

vi.mock('@/server/agent-draft-review-service', () => reviewService)

import { GET, POST } from './route'

function getRequest(url = 'http://localhost/api/agents/draft/reviews') {
  return new Request(url) as unknown as NextRequest
}

function postRequest(body: unknown) {
  return new Request('http://localhost/api/agents/draft/reviews', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

const draft = {
  name: '代码工程师',
  avatar: '🤖',
  description: 'desc',
  capabilities: ['代码实现'],
  systemPrompt: 'prompt',
  adapterName: 'custom',
  modelProvider: 'deepseek',
  modelId: 'deepseek-v4-flash',
  toolNames: ['fs_read'],
  supportsVision: true,
  rationale: ['reason'],
  assumptions: [{ label: '模型', detail: 'default' }],
  toolPermissionSummaries: [{ toolName: 'fs_read', label: '读取文件', desc: '读取工作区内文件' }],
}

describe('/api/agents/draft/reviews', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('lists global review records for the management surface', async () => {
    reviewService.listGlobalAgentDraftReviews.mockResolvedValueOnce([
      {
        id: 'agdrv_1',
        source: 'user_create_agent',
        approvalStatus: 'APPROVED',
        approvalVersion: 2,
        requestedBy: 'operator',
        reason: 'review',
        resolvedBy: 'operator',
        decisionReason: 'approved',
        executedAgentId: null,
        proposedAgentName: '代码工程师',
        requestedCapability: '代码实现',
        roleBoundary: 'desc',
        requiredTools: ['fs_read'],
        requiredMemoryScopes: ['global'],
        fitScore: 80,
        fitBand: 'ready',
        fitReasons: ['bounded'],
        requestedAt: 1,
        resolvedAt: 2,
      },
    ])

    const response = await GET(getRequest('http://localhost/api/agents/draft/reviews?status=APPROVED&limit=10'))
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.reviews).toHaveLength(1)
    expect(body.reviews[0].approvalStatus).toBe('APPROVED')
    expect(reviewService.listGlobalAgentDraftReviews).toHaveBeenCalledWith({
      limit: 10,
      status: 'APPROVED',
    })
  })

  it('returns 400 for invalid list filters', async () => {
    const response = await GET(getRequest('http://localhost/api/agents/draft/reviews?status=PENDING'))

    expect(response.status).toBe(400)
    expect(reviewService.listGlobalAgentDraftReviews).not.toHaveBeenCalled()
  })

  it('returns a stored global review record', async () => {
    reviewService.requestGlobalAgentDraftReview.mockResolvedValueOnce({
      created: true,
      review: {
        id: 'agdrv_1',
        source: 'user_create_agent',
        approvalStatus: 'REQUESTED',
        approvalVersion: 1,
        requestedBy: 'operator',
        reason: null,
        proposedAgentName: '代码工程师',
        requestedCapability: '代码实现',
        roleBoundary: 'desc',
        requiredTools: ['fs_read'],
        requiredMemoryScopes: ['global'],
        fitScore: 80,
        fitBand: 'ready',
        fitReasons: ['bounded'],
        requestedAt: 1,
      },
    })

    const response = await POST(postRequest({ requestedBy: 'operator', draft }))
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.created).toBe(true)
    expect(body.review.id).toBe('agdrv_1')
    expect(reviewService.requestGlobalAgentDraftReview).toHaveBeenCalledWith({
      requestedBy: 'operator',
      draft,
      reason: undefined,
    })
  })

  it('returns 400 for invalid draft review payloads', async () => {
    const response = await POST(postRequest({ requestedBy: '', draft: null }))

    expect(response.status).toBe(400)
    expect(reviewService.requestGlobalAgentDraftReview).not.toHaveBeenCalled()
  })
})
