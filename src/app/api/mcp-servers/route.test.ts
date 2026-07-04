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
    createMcpServer: vi.fn(),
    listMcpServers: vi.fn(),
  }
})

vi.mock('@/server/mcp-service', () => service)

import { POST } from './route'

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/mcp-servers', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/mcp-servers', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 409 when the server already exists', async () => {
    service.createMcpServer.mockRejectedValueOnce(
      new service.McpServiceError('MCP server "demo" 已存在', 'MCP_SERVER_EXISTS'),
    )

    const response = await POST(
      jsonRequest({ name: 'demo', transport: 'stdio', command: 'cmd' }),
    )

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'MCP server "demo" 已存在' })
  })

  it('returns 201 on success', async () => {
    service.createMcpServer.mockResolvedValueOnce({ id: 'mcp_1' })

    const response = await POST(
      jsonRequest({ name: 'demo', transport: 'stdio', command: 'cmd', riskAcknowledged: true }),
    )

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ server: { id: 'mcp_1' } })
  })
})
