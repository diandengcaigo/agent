import { NextRequest } from 'next/server'
import { describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({
  requireMobileAuth: vi.fn(),
}))

const service = vi.hoisted(() => ({
  regenerateMobileResponse: vi.fn(),
}))

const conversationErrors = vi.hoisted(() => ({
  RegenerateConversationError: class RegenerateConversationError extends Error {
    constructor(
      message: string,
      public readonly code: 'CONVERSATION_NOT_FOUND' | 'NO_USER_MESSAGE_TO_REGENERATE',
    ) {
      super(message)
      this.name = 'RegenerateConversationError'
    }
  },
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
  return new NextRequest('http://localhost/api/mobile/conversations/conv_1/regenerate', { method: 'POST' })
}

describe('/api/mobile/conversations/:id/regenerate', () => {
  it('returns 404 when the conversation is missing', async () => {
    auth.requireMobileAuth.mockReturnValueOnce(null)
    service.regenerateMobileResponse.mockRejectedValueOnce(
      new conversationErrors.RegenerateConversationError('Conversation not found: conv_missing', 'CONVERSATION_NOT_FOUND'),
    )

    const response = await POST(request(), { params: Promise.resolve({ id: 'conv_missing' }) })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Conversation not found: conv_missing' })
  })
})
