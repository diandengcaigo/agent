import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const reviewService = vi.hoisted(() => ({
  listGlobalAgentDraftReviews: vi.fn(),
}))

vi.mock('@/server/agent-draft-review-service', () => reviewService)

import AgentDraftReviewsPage from './page'

describe('/agents/reviews page', () => {
  it('renders the global agent draft review management surface', async () => {
    reviewService.listGlobalAgentDraftReviews.mockResolvedValueOnce([
      {
        id: 'agdrv_1',
        source: 'user_create_agent',
        approvalStatus: 'REQUESTED',
        approvalVersion: 1,
        requestedBy: 'operator',
        reason: 'Needs review',
        resolvedBy: null,
        decisionReason: null,
        executedAgentId: null,
        proposedAgentName: '代码工程师',
        requestedCapability: '代码实现',
        roleBoundary: 'Bounded coding agent',
        requiredTools: ['fs_read'],
        requiredMemoryScopes: ['global'],
        fitScore: 82,
        fitBand: 'ready',
        fitReasons: ['Tool scope is bounded.'],
        requestedAt: 1,
        resolvedAt: null,
      },
    ])

    const html = renderToStaticMarkup(await AgentDraftReviewsPage())

    expect(html).toContain('Agent draft reviews')
    expect(html).toContain('Review Management')
    expect(html).toContain('代码工程师')
    expect(reviewService.listGlobalAgentDraftReviews).toHaveBeenCalledWith({ limit: 50 })
  })
})
