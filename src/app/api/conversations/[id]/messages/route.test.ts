import { describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => ({
  getConversationById: vi.fn(),
  clearConversationHistory: vi.fn(),
  listMessages: vi.fn(),
  sendMessage: vi.fn(),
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

vi.mock('@/server/conversation-service', () => service)

import { DELETE, GET, POST } from './route'

function jsonRequest(body: unknown, url = 'http://localhost/api/conversations/conv_1/messages') {
  return new Request(url, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/conversations/:id/messages', () => {
  it('returns 404 when the conversation is missing on list', async () => {
    service.getConversationById.mockResolvedValueOnce(null)

    const response = await GET(new Request('http://localhost/api/conversations/conv_missing/messages') as NextRequest, {
      params: Promise.resolve({ id: 'conv_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Conversation not found: conv_missing' })
  })

  it('returns 404 when the conversation is missing on send', async () => {
    service.sendMessage.mockRejectedValueOnce(
      new service.ConversationServiceError('Conversation not found: conv_missing', 'CONVERSATION_NOT_FOUND'),
    )

    const response = await POST(jsonRequest({ content: 'hello' }), {
      params: Promise.resolve({ id: 'conv_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Conversation not found: conv_missing' })
  })

  it('returns 404 when the conversation is missing on clear', async () => {
    service.clearConversationHistory.mockRejectedValueOnce(
      new service.ConversationServiceError('Conversation not found: conv_missing', 'CONVERSATION_NOT_FOUND'),
    )

    const response = await DELETE(jsonRequest({}, 'http://localhost/api/conversations/conv_missing/messages'), {
      params: Promise.resolve({ id: 'conv_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Conversation not found: conv_missing' })
  })

  it('returns 409 when active runs block clear', async () => {
    service.clearConversationHistory.mockRejectedValueOnce(
      new service.ConversationServiceError(
        'Cannot clear conversation history while agent runs are active',
        'ACTIVE_AGENT_RUNS',
      ),
    )

    const response = await DELETE(jsonRequest({}, 'http://localhost/api/conversations/conv_1/messages'), {
      params: Promise.resolve({ id: 'conv_1' }),
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({
      error: 'Cannot clear conversation history while agent runs are active',
    })
  })

  it('returns send result on success', async () => {
    service.sendMessage.mockResolvedValueOnce({
      messageId: 'msg_1',
      runIds: ['run_1'],
    })

    const response = await POST(jsonRequest({ content: 'hello' }), {
      params: Promise.resolve({ id: 'conv_1' }),
    })

    expect(response.status).toBe(202)
    expect(await response.json()).toEqual({ messageId: 'msg_1', runIds: ['run_1'] })
  })

  it('returns 500 for an unexpected send failure', async () => {
    service.sendMessage.mockRejectedValueOnce(new Error('boom'))

    const response = await POST(jsonRequest({ content: 'hello' }), {
      params: Promise.resolve({ id: 'conv_1' }),
    })

    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'boom' })
  })
})
