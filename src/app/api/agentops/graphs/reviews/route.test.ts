import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  requestGraphDraftReview: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { POST } from './route'

describe('/api/agentops/graphs/reviews', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('requests graph draft review', async () => {
    service.requestGraphDraftReview.mockResolvedValue({
      review: reviewRecord(),
      created: true,
    })

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      requestedBy: 'operator',
      reason: 'Review draft.',
    }))

    expect(response.status).toBe(201)
    expect(service.requestGraphDraftReview).toHaveBeenCalledWith({
      projectId: 'prj_1',
      requestedBy: 'operator',
      reason: 'Review draft.',
    })
    await expect(response.json()).resolves.toMatchObject({
      review: { approvalId: 'papr_1', graphDraftEventId: 'pevt_1' },
      created: true,
    })
  })

  it('returns an existing graph draft review', async () => {
    service.requestGraphDraftReview.mockResolvedValue({
      review: reviewRecord(),
      created: false,
    })

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      requestedBy: 'operator',
    }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ created: false })
  })

  it('maps missing saved draft to 404', async () => {
    service.requestGraphDraftReview.mockRejectedValue(
      new service.GraphRuntimeGateServiceError('Saved graph draft not found', 'GRAPH_RUNTIME_SAVED_DRAFT_NOT_FOUND'),
    )

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      requestedBy: 'operator',
    }))

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toMatchObject({ code: 'GRAPH_RUNTIME_SAVED_DRAFT_NOT_FOUND' })
  })
})

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/agentops/graphs/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function reviewRecord() {
  return {
    id: 'gdrv_papr_1',
    projectId: 'prj_1',
    graphId: 'graph_prj_1',
    graphVersion: 1,
    graphDraftEventId: 'pevt_1',
    approvalId: 'papr_1',
    approvalStatus: 'REQUESTED',
    requestedBy: 'operator',
    reason: 'Review draft.',
    sourceEventId: 'pevt_2',
    requestedAt: 3,
  }
}
