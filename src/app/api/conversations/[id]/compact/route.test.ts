import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => ({
  compactConversation: vi.fn(),
  ContextCompactionError: class ContextCompactionError extends Error {
    constructor(
      message: string,
      public readonly code: 'CONVERSATION_NOT_FOUND' | 'NO_COMPACTABLE_HISTORY' | 'NO_COMPACTABLE_TEXT',
    ) {
      super(message)
      this.name = 'ContextCompactionError'
    }
  },
}))

vi.mock('@/server/context-compaction-service', () => service)

import { POST } from './route'

describe('/api/conversations/:id/compact', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 404 when the conversation is missing', async () => {
    service.compactConversation.mockRejectedValueOnce(
      new service.ContextCompactionError('Conversation not found: conv_missing', 'CONVERSATION_NOT_FOUND'),
    )

    const response = await POST(new Request('http://localhost/api/conversations/conv_missing/compact') as NextRequest, {
      params: Promise.resolve({ id: 'conv_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Conversation not found: conv_missing' })
  })

  it('returns 400 when there is nothing to compact', async () => {
    service.compactConversation.mockRejectedValueOnce(
      new service.ContextCompactionError('No compactable history yet', 'NO_COMPACTABLE_HISTORY'),
    )

    const response = await POST(new Request('http://localhost/api/conversations/conv_1/compact') as NextRequest, {
      params: Promise.resolve({ id: 'conv_1' }),
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'No compactable history yet' })
  })

  it('returns the compaction result on success', async () => {
    service.compactConversation.mockResolvedValueOnce({
      summary: { id: 'sum_1' },
      message: { id: 'msg_1' },
    })

    const response = await POST(new Request('http://localhost/api/conversations/conv_1/compact') as NextRequest, {
      params: Promise.resolve({ id: 'conv_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      summary: { id: 'sum_1' },
      message: { id: 'msg_1' },
    })
  })
})
