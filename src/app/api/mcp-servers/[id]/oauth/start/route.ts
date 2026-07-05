import { NextRequest, NextResponse } from 'next/server'

import { McpOAuthError, startBrowserOAuthForServer } from '@/server/mcp-oauth'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function POST(req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  const origin = new URL(req.url).origin

  try {
    const result = await startBrowserOAuthForServer(id, origin)
    return NextResponse.json({ result })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      err instanceof McpOAuthError && err.code === 'MCP_SERVER_NOT_FOUND'
        ? 404
        : err instanceof McpOAuthError && err.code === 'MCP_SERVER_NOT_BROWSER_OAUTH'
          ? 409
          : err instanceof McpOAuthError &&
              (err.code === 'MCP_SERVER_MISSING_CLIENT_ID' || err.code === 'MCP_SERVER_MISSING_URL')
            ? 400
            : err instanceof McpOAuthError && err.code === 'MCP_SERVER_AUTHORIZATION_NOT_COMPLETE'
              ? 409
              : err instanceof McpOAuthError
                ? 500
                : 500
    return NextResponse.json({ error: message }, { status })
  }
}
