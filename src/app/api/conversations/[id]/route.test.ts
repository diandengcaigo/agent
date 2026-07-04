import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => {
  class ConversationServiceError extends Error {
    constructor(
      message: string,
      public readonly code: 'CONVERSATION_NOT_FOUND' | 'ACTIVE_AGENT_RUNS' | 'MESSAGE_NOT_FOUND',
    ) {
      super(message)
      this.name = 'ConversationServiceError'
    }
  }

  return {
    ConversationServiceError,
    addAgentsToConversation: vi.fn(),
    deleteConversation: vi.fn(),
    renameConversation: vi.fn(),
    setConversationApprovalMode: vi.fn(),
    toggleArchiveConversation: vi.fn(),
    togglePinConversation: vi.fn(),
  }
})

vi.mock('@/server/conversation-service', () => service)

import { DELETE, PATCH } from './route'

function patchRequest(body: unknown) {
  return new Request('http://localhost/api/conversations/conv_1', {
    method: 'PATCH',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/conversations/:id', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 404 for a missing conversation on delete', async () => {
    service.deleteConversation.mockRejectedValueOnce(
      new service.ConversationServiceError('Conversation not found: conv_1', 'CONVERSATION_NOT_FOUND'),
    )

    const response = await DELETE(new Request('http://localhost/api/conversations/conv_1') as NextRequest, {
      params: Promise.resolve({ id: 'conv_1' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Conversation not found: conv_1' })
  })

  it('returns 500 for an unexpected delete failure', async () => {
    service.deleteConversation.mockRejectedValueOnce(new Error('disk full'))

    const response = await DELETE(new Request('http://localhost/api/conversations/conv_1') as NextRequest, {
      params: Promise.resolve({ id: 'conv_1' }),
    })

    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'disk full' })
  })

  it('returns 409 when a patch is blocked by active agent runs', async () => {
    service.renameConversation.mockRejectedValueOnce(
      new service.ConversationServiceError(
        'Cannot rename conversation while agent runs are active',
        'ACTIVE_AGENT_RUNS',
      ),
    )

    const response = await PATCH(patchRequest({ title: 'Updated title' }), {
      params: Promise.resolve({ id: 'conv_1' }),
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({
      error: 'Cannot rename conversation while agent runs are active',
    })
  })

  it('returns 404 when a patch targets a missing conversation', async () => {
    service.renameConversation.mockRejectedValueOnce(
      new service.ConversationServiceError('Conversation not found: conv_1', 'CONVERSATION_NOT_FOUND'),
    )

    const response = await PATCH(patchRequest({ title: 'Updated title' }), {
      params: Promise.resolve({ id: 'conv_1' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Conversation not found: conv_1' })
  })

  it('returns the updated conversation on success', async () => {
    service.renameConversation.mockResolvedValueOnce({ id: 'conv_1', title: 'Updated title' })

    const response = await PATCH(patchRequest({ title: 'Updated title' }), {
      params: Promise.resolve({ id: 'conv_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      conversation: { id: 'conv_1', title: 'Updated title' },
    })
  })
})
