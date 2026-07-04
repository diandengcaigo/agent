import { NextRequest } from 'next/server'
import { describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({
  requireMobileAuth: vi.fn(),
}))

const service = vi.hoisted(() => ({
  sendMobileMessage: vi.fn(),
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

function request(body: unknown) {
  return new NextRequest('http://localhost/api/mobile/conversations/conv_1/messages', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/mobile/conversations/:id/messages', () => {
  it('returns 404 when the conversation is missing', async () => {
    auth.requireMobileAuth.mockReturnValueOnce(null)
    service.sendMobileMessage.mockRejectedValueOnce(
      new conversationErrors.ConversationServiceError('Conversation not found: conv_missing', 'CONVERSATION_NOT_FOUND'),
    )

    const response = await POST(request({ content: 'hello' }), {
      params: Promise.resolve({ id: 'conv_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Conversation not found: conv_missing' })
  })

  it('returns 202 on success', async () => {
    auth.requireMobileAuth.mockReturnValueOnce(null)
    service.sendMobileMessage.mockResolvedValueOnce({ messageId: 'msg_1', runIds: ['run_1'] })

    const response = await POST(request({ content: 'hello' }), {
      params: Promise.resolve({ id: 'conv_1' }),
    })

    expect(response.status).toBe(202)
    expect(await response.json()).toEqual({ messageId: 'msg_1', runIds: ['run_1'] })
  })
})
