import { describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => ({
  withdrawLatestUserMessage: vi.fn(),
  ConversationServiceError: class ConversationServiceError extends Error {
    constructor(
      message: string,
      public readonly code: 'MESSAGE_NOT_FOUND' | 'MESSAGE_NOT_LATEST' | 'MESSAGE_NOT_EDITABLE' | 'MESSAGE_EMPTY',
    ) {
      super(message)
      this.name = 'ConversationServiceError'
    }
  },
}))

vi.mock('@/server/conversation-service', () => service)

import { POST } from './route'

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/messages/msg_1/withdraw', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/messages/:id/withdraw', () => {
  it('returns 404 for a missing message', async () => {
    service.withdrawLatestUserMessage.mockRejectedValueOnce(
      new service.ConversationServiceError('Message not found: msg_missing', 'MESSAGE_NOT_FOUND'),
    )

    const response = await POST(jsonRequest({ conversationId: 'conv_1' }), {
      params: Promise.resolve({ id: 'msg_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Message not found: msg_missing' })
  })

  it('returns 400 for a validation failure', async () => {
    service.withdrawLatestUserMessage.mockRejectedValueOnce(
      new service.ConversationServiceError('Only the latest user message can be withdrawn', 'MESSAGE_NOT_LATEST'),
    )

    const response = await POST(jsonRequest({ conversationId: 'conv_1' }), {
      params: Promise.resolve({ id: 'msg_1' }),
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'Only the latest user message can be withdrawn' })
  })

  it('returns the withdraw result on success', async () => {
    service.withdrawLatestUserMessage.mockResolvedValueOnce({
      deletedMessageIds: ['msg_1'],
      deletedArtifactIds: ['art_1'],
    })

    const response = await POST(jsonRequest({ conversationId: 'conv_1' }), {
      params: Promise.resolve({ id: 'msg_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      deletedMessageIds: ['msg_1'],
      deletedArtifactIds: ['art_1'],
    })
  })
})
