import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => ({
  toggleBookmarkedMessage: vi.fn(),
  ConversationServiceError: class ConversationServiceError extends Error {
    constructor(
      message: string,
      public readonly code: 'CONVERSATION_NOT_FOUND' | 'MESSAGE_NOT_FOUND',
    ) {
      super(message)
      this.name = 'ConversationServiceError'
    }
  },
}))

vi.mock('@/server/conversation-service', () => service)

import { POST } from './route'

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/messages/msg_1/bookmark', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/messages/:id/bookmark', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 404 for a missing message', async () => {
    service.toggleBookmarkedMessage.mockRejectedValueOnce(
      new service.ConversationServiceError('Message not found: msg_missing', 'MESSAGE_NOT_FOUND'),
    )

    const response = await POST(jsonRequest({ conversationId: 'conv_1' }), {
      params: Promise.resolve({ id: 'msg_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Message not found: msg_missing' })
  })

  it('returns the bookmark result on success', async () => {
    service.toggleBookmarkedMessage.mockResolvedValueOnce({
      bookmarkedMessageIds: ['msg_1'],
      bookmarked: true,
    })

    const response = await POST(jsonRequest({ conversationId: 'conv_1' }), {
      params: Promise.resolve({ id: 'msg_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      bookmarkedMessageIds: ['msg_1'],
      bookmarked: true,
    })
  })
})
