import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => {
  class McpServiceError extends Error {
    constructor(
      message: string,
      public readonly code:
        | 'MCP_SERVER_EXISTS'
        | 'MCP_SERVER_NOT_FOUND'
        | 'MCP_SERVER_VALIDATION'
        | 'MCP_SERVER_RISK_ACK_REQUIRED'
        | 'MCP_SERVER_UPDATE_MISSING_ROW',
    ) {
      super(message)
      this.name = 'McpServiceError'
    }
  }

  return {
    McpServiceError,
    deleteMcpServer: vi.fn(),
    updateMcpServer: vi.fn(),
  }
})

vi.mock('@/server/mcp-service', () => service)

import { DELETE, PATCH } from './route'

function patchRequest(body: unknown) {
  return new Request('http://localhost/api/mcp-servers/mcp_1', {
    method: 'PATCH',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/mcp-servers/:id', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 404 when the server is missing on patch', async () => {
    service.updateMcpServer.mockRejectedValueOnce(
      new service.McpServiceError('MCP server not found: mcp_missing', 'MCP_SERVER_NOT_FOUND'),
    )

    const response = await PATCH(patchRequest({ name: 'demo' }), {
      params: Promise.resolve({ id: 'mcp_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'MCP server not found: mcp_missing' })
  })

  it('returns 404 when the server is missing on delete', async () => {
    service.deleteMcpServer.mockRejectedValueOnce(
      new service.McpServiceError('MCP server not found: mcp_missing', 'MCP_SERVER_NOT_FOUND'),
    )

    const response = await DELETE(new Request('http://localhost/api/mcp-servers/mcp_missing') as NextRequest, {
      params: Promise.resolve({ id: 'mcp_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'MCP server not found: mcp_missing' })
  })

  it('returns 200 on delete success', async () => {
    service.deleteMcpServer.mockResolvedValueOnce(undefined)

    const response = await DELETE(new Request('http://localhost/api/mcp-servers/mcp_1') as NextRequest, {
      params: Promise.resolve({ id: 'mcp_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
  })
})
