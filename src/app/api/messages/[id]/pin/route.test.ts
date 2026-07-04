import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => ({
  togglePinnedMessage: vi.fn(),
  ConversationServiceError: class ConversationServiceError extends Error {
    constructor(
      message: string,
      public readonly code: 'CONVERSATION_NOT_FOUND' | 'MESSAGE_NOT_FOUND' | 'PIN_LIMIT_EXCEEDED',
    ) {
      super(message)
      this.name = 'ConversationServiceError'
    }
  },
}))

vi.mock('@/server/conversation-service', () => service)

import { POST } from './route'

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/messages/msg_1/pin', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/messages/:id/pin', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 404 for a missing message', async () => {
    service.togglePinnedMessage.mockRejectedValueOnce(
      new service.ConversationServiceError('Message not found: msg_missing', 'MESSAGE_NOT_FOUND'),
    )

    const response = await POST(jsonRequest({ conversationId: 'conv_1' }), {
      params: Promise.resolve({ id: 'msg_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Message not found: msg_missing' })
  })

  it('returns 409 when the pin limit is exceeded', async () => {
    service.togglePinnedMessage.mockRejectedValueOnce(
      new service.ConversationServiceError('Pin limit exceeded', 'PIN_LIMIT_EXCEEDED'),
    )

    const response = await POST(jsonRequest({ conversationId: 'conv_1' }), {
      params: Promise.resolve({ id: 'msg_1' }),
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'Pin limit exceeded' })
  })

  it('returns the pin result on success', async () => {
    service.togglePinnedMessage.mockResolvedValueOnce({
      pinnedMessageIds: ['msg_1'],
      pinned: true,
    })

    const response = await POST(jsonRequest({ conversationId: 'conv_1' }), {
      params: Promise.resolve({ id: 'msg_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      pinnedMessageIds: ['msg_1'],
      pinned: true,
    })
  })
})
