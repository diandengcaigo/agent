import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => ({
  PendingDispatchPlanError: class PendingDispatchPlanError extends Error {
    constructor(
      message: string,
      public readonly code:
        | 'PENDING_DISPATCH_PLAN_NOT_FOUND'
        | 'PENDING_DISPATCH_PLAN_INVALID',
    ) {
      super(message)
      this.name = 'PendingDispatchPlanError'
    }
  },
  pendingDispatchPlans: {
    get: vi.fn(),
    approve: vi.fn(),
    reject: vi.fn(),
  },
  reviseDispatchPlan: vi.fn(),
}))

vi.mock('@/server/pending-dispatch-plans', () => service)
vi.mock('@/server/conversation-service', () => ({
  reviseDispatchPlan: service.reviseDispatchPlan,
}))

import { POST } from './route'

function request(body: unknown) {
  return new Request('http://localhost/api/conversations/conv_1/pending-dispatch-plans/plan_1', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/conversations/:id/pending-dispatch-plans/:planId', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 404 when the plan is missing', async () => {
    service.pendingDispatchPlans.get.mockReturnValueOnce(undefined)

    const response = await POST(request({ action: 'approve' }), {
      params: Promise.resolve({ id: 'conv_1', planId: 'plan_1' }),
    })

    expect(response.status).toBe(404)
  })

  it('returns 409 when approve validation fails', async () => {
    service.pendingDispatchPlans.get.mockReturnValueOnce({ id: 'plan_1', conversationId: 'conv_1' })
    service.pendingDispatchPlans.approve.mockImplementationOnce(() => {
      throw new service.PendingDispatchPlanError('Invalid plan', 'PENDING_DISPATCH_PLAN_INVALID')
    })

    const response = await POST(request({ action: 'approve' }), {
      params: Promise.resolve({ id: 'conv_1', planId: 'plan_1' }),
    })

    expect(response.status).toBe(409)
  })

  it('returns 500 when revise fails with an unexpected error', async () => {
    service.pendingDispatchPlans.get.mockReturnValueOnce({ id: 'plan_1', conversationId: 'conv_1' })
    service.reviseDispatchPlan.mockRejectedValueOnce(new Error('replan failed'))

    const response = await POST(request({ action: 'revise', feedback: 'needs work' }), {
      params: Promise.resolve({ id: 'conv_1', planId: 'plan_1' }),
    })

    expect(response.status).toBe(500)
  })
})
