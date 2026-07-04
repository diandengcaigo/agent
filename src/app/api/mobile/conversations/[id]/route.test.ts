import { NextRequest } from 'next/server'
import { describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({
  requireMobileAuth: vi.fn(),
}))

const service = vi.hoisted(() => ({
  getMobileConversationDetail: vi.fn(),
  MobileServiceError: class MobileServiceError extends Error {
    constructor(
      message: string,
      public readonly code: 'MOBILE_CONVERSATION_NOT_FOUND' | 'MOBILE_ARTIFACT_NOT_FOUND',
    ) {
      super(message)
      this.name = 'MobileServiceError'
    }
  },
}))

vi.mock('@/server/mobile-auth', () => auth)
vi.mock('@/server/mobile-service', () => service)

import { GET } from './route'

function request() {
  return new NextRequest('http://localhost/api/mobile/conversations/conv_1', { method: 'GET' })
}

describe('/api/mobile/conversations/:id', () => {
  it('returns 404 when missing', async () => {
    auth.requireMobileAuth.mockReturnValueOnce(null)
    service.getMobileConversationDetail.mockRejectedValueOnce(
      new service.MobileServiceError('Conversation not found: conv_missing', 'MOBILE_CONVERSATION_NOT_FOUND'),
    )

    const response = await GET(request(), { params: Promise.resolve({ id: 'conv_missing' }) })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Conversation not found: conv_missing' })
  })
})
