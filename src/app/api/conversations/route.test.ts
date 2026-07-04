import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => {
  class CreateConversationError extends Error {
    constructor(
      message: string,
      public readonly code:
        | 'AGENTS_REQUIRED'
        | 'INVALID_SINGLE_AGENT_COUNT'
        | 'INVALID_GROUP_AGENT_COUNT'
        | 'AGENTS_NOT_FOUND'
        | 'BOUND_PATH_WINDOWS_ABSOLUTE_REQUIRED'
        | 'BOUND_PATH_NOT_ABSOLUTE'
        | 'BOUND_PATH_NOT_FOUND'
        | 'BOUND_PATH_NOT_DIRECTORY'
        | 'BOUND_PATH_NOT_READABLE_WRITABLE'
        | 'BOUND_PATH_NOT_ALLOWED',
    ) {
      super(message)
      this.name = 'CreateConversationError'
    }
  }

  return {
    CreateConversationError,
    createConversation: vi.fn(),
    listConversations: vi.fn(),
  }
})

vi.mock('@/server/conversation-service', () => service)

import { POST } from './route'

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/conversations', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/conversations', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 404 when agent ids are missing', async () => {
    service.createConversation.mockRejectedValueOnce(
      new service.CreateConversationError('Agents not found: agent_1', 'AGENTS_NOT_FOUND'),
    )

    const response = await POST(jsonRequest({ mode: 'single', agentIds: ['agent_1'] }))

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Agents not found: agent_1' })
  })

  it('returns 403 when a bound path is rejected', async () => {
    service.createConversation.mockRejectedValueOnce(
      new service.CreateConversationError('Path is not allowed (system / sensitive directory): C:\\Windows', 'BOUND_PATH_NOT_ALLOWED'),
    )

    const response = await POST(
      jsonRequest({ mode: 'single', agentIds: ['agent_1'], boundPath: 'C:\\Windows' }),
    )

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({
      error: 'Path is not allowed (system / sensitive directory): C:\\Windows',
    })
  })

  it('returns the created conversation on success', async () => {
    service.createConversation.mockResolvedValueOnce({ id: 'conv_1' })

    const response = await POST(jsonRequest({ mode: 'single', agentIds: ['agent_1'] }))

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ conversation: { id: 'conv_1' } })
  })
})
