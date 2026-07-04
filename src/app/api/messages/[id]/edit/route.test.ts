import { describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => ({
  editAndResendLatestUserMessage: vi.fn(),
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
  return new Request('http://localhost/api/messages/msg_1/edit', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/messages/:id/edit', () => {
  it('returns 404 for a missing message', async () => {
    service.editAndResendLatestUserMessage.mockRejectedValueOnce(
      new service.ConversationServiceError('Message not found: msg_missing', 'MESSAGE_NOT_FOUND'),
    )

    const response = await POST(jsonRequest({ conversationId: 'conv_1', content: 'Updated' }), {
      params: Promise.resolve({ id: 'msg_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Message not found: msg_missing' })
  })

  it('returns 400 for a validation failure', async () => {
    service.editAndResendLatestUserMessage.mockRejectedValueOnce(
      new service.ConversationServiceError('Only user messages can be edited', 'MESSAGE_NOT_EDITABLE'),
    )

    const response = await POST(jsonRequest({ conversationId: 'conv_1', content: 'Updated' }), {
      params: Promise.resolve({ id: 'msg_1' }),
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'Only user messages can be edited' })
  })

  it('returns the edit result on success', async () => {
    service.editAndResendLatestUserMessage.mockResolvedValueOnce({
      deletedMessageIds: ['msg_1'],
      deletedArtifactIds: [],
      newMessage: { id: 'msg_2' },
      runIds: ['run_1'],
    })

    const response = await POST(jsonRequest({ conversationId: 'conv_1', content: 'Updated' }), {
      params: Promise.resolve({ id: 'msg_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      deletedMessageIds: ['msg_1'],
      deletedArtifactIds: [],
      newMessage: { id: 'msg_2' },
      runIds: ['run_1'],
    })
  })
})
