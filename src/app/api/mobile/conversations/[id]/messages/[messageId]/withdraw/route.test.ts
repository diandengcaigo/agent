import { NextRequest } from 'next/server'
import { describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({
  requireMobileAuth: vi.fn(),
}))

const service = vi.hoisted(() => ({
  withdrawMobileMessage: vi.fn(),
}))

const conversationErrors = vi.hoisted(() => ({
  ConversationServiceError: class ConversationServiceError extends Error {
    constructor(
      message: string,
      public readonly code:
        | 'CONVERSATION_NOT_FOUND'
        | 'MESSAGE_NOT_FOUND'
        | 'MESSAGE_NOT_LATEST'
        | 'MESSAGE_NOT_EDITABLE'
        | 'MESSAGE_EMPTY'
        | 'ACTIVE_AGENT_RUNS',
    ) {
      super(message)
      this.name = 'ConversationServiceError'
    }
  },
}))

vi.mock('@/server/mobile-auth', () => auth)
vi.mock('@/server/mobile-service', () => service)
vi.mock('@/server/conversation-service', () => conversationErrors)

import { POST } from './route'

function request() {
  return new NextRequest('http://localhost/api/mobile/conversations/conv_1/messages/msg_1/withdraw', {
    method: 'POST',
  })
}

describe('/api/mobile/conversations/:id/messages/:messageId/withdraw', () => {
  it('returns 404 when the conversation is missing', async () => {
    auth.requireMobileAuth.mockReturnValueOnce(null)
    service.withdrawMobileMessage.mockRejectedValueOnce(
      new conversationErrors.ConversationServiceError('Conversation not found: conv_missing', 'CONVERSATION_NOT_FOUND'),
    )

    const response = await POST(request(), {
      params: Promise.resolve({ id: 'conv_missing', messageId: 'msg_1' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Conversation not found: conv_missing' })
  })

  it('returns 409 when the message is not latest', async () => {
    auth.requireMobileAuth.mockReturnValueOnce(null)
    service.withdrawMobileMessage.mockRejectedValueOnce(
      new conversationErrors.ConversationServiceError(
        'Only the latest user message can be withdrawn',
        'MESSAGE_NOT_LATEST',
      ),
    )

    const response = await POST(request(), {
      params: Promise.resolve({ id: 'conv_1', messageId: 'msg_1' }),
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({
      error: 'Only the latest user message can be withdrawn',
    })
  })
})
