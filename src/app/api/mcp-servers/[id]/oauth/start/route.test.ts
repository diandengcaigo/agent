import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => {
  class McpOAuthError extends Error {
    constructor(
      message: string,
      public readonly code:
        | 'MCP_SERVER_NOT_FOUND'
        | 'MCP_SERVER_NOT_BROWSER_OAUTH'
        | 'MCP_SERVER_MISSING_CLIENT_ID'
        | 'MCP_SERVER_MISSING_URL'
        | 'MCP_SERVER_AUTHORIZATION_NOT_COMPLETE'
        | 'MCP_SERVER_ROW_MISSING'
        | 'MCP_SERVER_CODE_VERIFIER_MISSING',
    ) {
      super(message)
      this.name = 'McpOAuthError'
    }
  }

  return {
    McpOAuthError,
    startBrowserOAuthForServer: vi.fn(),
  }
})

vi.mock('@/server/mcp-oauth', () => service)

import { POST } from './route'

describe('/api/mcp-servers/:id/oauth/start', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 404 when the server is missing', async () => {
    service.startBrowserOAuthForServer.mockRejectedValueOnce(
      new service.McpOAuthError('MCP server not found: mcp_missing', 'MCP_SERVER_NOT_FOUND'),
    )

    const response = await POST(new Request('http://localhost/api/mcp-servers/mcp_missing/oauth/start') as NextRequest, {
      params: Promise.resolve({ id: 'mcp_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'MCP server not found: mcp_missing' })
  })

  it('returns 409 when the server is not browser oauth capable', async () => {
    service.startBrowserOAuthForServer.mockRejectedValueOnce(
      new service.McpOAuthError(
        'Browser OAuth is only enabled for oauth_authorization_code servers',
        'MCP_SERVER_NOT_BROWSER_OAUTH',
      ),
    )

    const response = await POST(new Request('http://localhost/api/mcp-servers/mcp_1/oauth/start') as NextRequest, {
      params: Promise.resolve({ id: 'mcp_1' }),
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({
      error: 'Browser OAuth is only enabled for oauth_authorization_code servers',
    })
  })

  it('returns the OAuth start result on success', async () => {
    service.startBrowserOAuthForServer.mockResolvedValueOnce({
      status: 'WAITING',
      authorizationUrl: 'https://example.com/auth',
      redirectUri: 'http://localhost/callback',
    })

    const response = await POST(new Request('http://localhost/api/mcp-servers/mcp_1/oauth/start') as NextRequest, {
      params: Promise.resolve({ id: 'mcp_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      result: {
        status: 'WAITING',
        authorizationUrl: 'https://example.com/auth',
        redirectUri: 'http://localhost/callback',
      },
    })
  })
})
