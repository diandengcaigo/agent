import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => {
  class RegenerateConversationError extends Error {
    constructor(
      message: string,
      public readonly code: 'CONVERSATION_NOT_FOUND' | 'NO_USER_MESSAGE_TO_REGENERATE',
    ) {
      super(message)
      this.name = 'RegenerateConversationError'
    }
  }

  return {
    RegenerateConversationError,
    regenerateLatestResponse: vi.fn(),
  }
})

vi.mock('@/server/conversation-service', () => service)

import { POST } from './route'

describe('/api/conversations/:id/regenerate', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 404 when the conversation is missing', async () => {
    service.regenerateLatestResponse.mockRejectedValueOnce(
      new service.RegenerateConversationError('Conversation not found: conv_missing', 'CONVERSATION_NOT_FOUND'),
    )

    const response = await POST(new Request('http://localhost/api/conversations/conv_missing/regenerate') as NextRequest, {
      params: Promise.resolve({ id: 'conv_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Conversation not found: conv_missing' })
  })

  it('returns 400 when there is no user message to regenerate from', async () => {
    service.regenerateLatestResponse.mockRejectedValueOnce(
      new service.RegenerateConversationError('No user message to regenerate from', 'NO_USER_MESSAGE_TO_REGENERATE'),
    )

    const response = await POST(new Request('http://localhost/api/conversations/conv_1/regenerate') as NextRequest, {
      params: Promise.resolve({ id: 'conv_1' }),
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'No user message to regenerate from' })
  })

  it('returns the regenerate result on success', async () => {
    service.regenerateLatestResponse.mockResolvedValueOnce({
      deletedMessageIds: ['msg_old'],
      deletedArtifactIds: [],
      triggerMessageId: 'msg_user',
      runIds: ['run_1'],
    })

    const response = await POST(new Request('http://localhost/api/conversations/conv_1/regenerate') as NextRequest, {
      params: Promise.resolve({ id: 'conv_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      deletedMessageIds: ['msg_old'],
      deletedArtifactIds: [],
      triggerMessageId: 'msg_user',
      runIds: ['run_1'],
    })
  })
})
