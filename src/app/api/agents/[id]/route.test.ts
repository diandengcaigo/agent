import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => {
  class AgentServiceError extends Error {
    constructor(
      message: string,
      public readonly code:
        | 'AGENT_NOT_FOUND'
        | 'AGENT_BUILTIN_DELETE'
        | 'AGENT_CREATE_VALIDATION'
        | 'AGENT_UPDATE_VALIDATION'
        | 'AGENT_UPDATE_MISSING_ROW',
    ) {
      super(message)
      this.name = 'AgentServiceError'
    }
  }

  return {
    AgentServiceError,
    deleteCustomAgent: vi.fn(),
    updateCustomAgent: vi.fn(),
  }
})

vi.mock('@/server/agent-service', () => service)

import { DELETE, PATCH } from './route'

function patchRequest(body: unknown) {
  return new Request('http://localhost/api/agents/ag_1', {
    method: 'PATCH',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/agents/:id', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 404 when agent is missing on patch', async () => {
    service.updateCustomAgent.mockRejectedValueOnce(
      new service.AgentServiceError('Agent not found: ag_missing', 'AGENT_NOT_FOUND'),
    )

    const response = await PATCH(patchRequest({ name: 'Updated' }), {
      params: Promise.resolve({ id: 'ag_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Agent not found: ag_missing' })
  })

  it('returns 403 when deleting a builtin agent', async () => {
    service.deleteCustomAgent.mockRejectedValueOnce(
      new service.AgentServiceError('Built-in agents cannot be deleted', 'AGENT_BUILTIN_DELETE'),
    )

    const response = await DELETE(new Request('http://localhost/api/agents/ag_builtin') as NextRequest, {
      params: Promise.resolve({ id: 'ag_builtin' }),
    })

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'Built-in agents cannot be deleted' })
  })

  it('returns the updated agent on success', async () => {
    service.updateCustomAgent.mockResolvedValueOnce({ id: 'ag_1' })

    const response = await PATCH(patchRequest({ name: 'Updated' }), {
      params: Promise.resolve({ id: 'ag_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ agent: { id: 'ag_1' } })
  })
})
