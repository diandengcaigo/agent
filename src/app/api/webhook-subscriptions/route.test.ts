import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => ({
  WebhookServiceError: class WebhookServiceError extends Error {
    constructor(
      message: string,
      public readonly code:
        | 'WEBHOOK_SUBSCRIPTION_NAME_TAKEN'
        | 'WEBHOOK_SUBSCRIPTION_PATH_TAKEN'
        | 'WEBHOOK_SUBSCRIPTION_NOT_FOUND'
        | 'WEBHOOK_EVENT_ROW_MISSING',
    ) {
      super(message)
      this.name = 'WebhookServiceError'
    }
  },
  createSubscription: vi.fn(),
}))

vi.mock('@/server/webhook-service', () => service)

import { POST } from './route'

describe('/api/webhook-subscriptions', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 409 when the path is already taken', async () => {
    service.createSubscription.mockRejectedValueOnce(
      new service.WebhookServiceError('Webhook path already taken: /hook', 'WEBHOOK_SUBSCRIPTION_PATH_TAKEN'),
    )

    const response = await POST(
      new Request('http://localhost/api/webhook-subscriptions', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Webhook',
          path: '/hook',
          secret: 'supersecret',
          prompt: 'Handle payload',
          skillIds: [],
          agentId: 'ag_1',
          conversationId: 'conv_1',
        }),
        headers: { 'content-type': 'application/json' },
      }) as unknown as NextRequest,
    )

    expect(response.status).toBe(409)
  })

  it('returns 500 for unexpected creation failures', async () => {
    service.createSubscription.mockRejectedValueOnce(new Error('db offline'))

    const response = await POST(
      new Request('http://localhost/api/webhook-subscriptions', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Webhook',
          path: '/hook',
          secret: 'supersecret',
          prompt: 'Handle payload',
          skillIds: [],
          agentId: 'ag_1',
          conversationId: 'conv_1',
        }),
        headers: { 'content-type': 'application/json' },
      }) as unknown as NextRequest,
    )

    expect(response.status).toBe(500)
  })
})
