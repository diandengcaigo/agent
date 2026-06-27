import { NextRequest, NextResponse } from 'next/server'

import { finishBrowserOAuthForServer, findBrowserOAuthServerByState } from '@/server/mcp-oauth'

export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')

  if (!code) {
    return NextResponse.json({ error: 'Missing OAuth code' }, { status: 400 })
  }
  if (!state) {
    return NextResponse.json({ error: 'Missing OAuth state' }, { status: 400 })
  }

  const server = await findBrowserOAuthServerByState(state)
  if (!server) {
    return NextResponse.json({ error: 'OAuth session not found' }, { status: 404 })
  }

  try {
    await finishBrowserOAuthForServer(server.id, code, url.origin)
    return NextResponse.redirect(new URL('/management?mcp_oauth=success', url))
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.redirect(new URL(`/management?mcp_oauth=error&message=${encodeURIComponent(message)}`, url))
  }
}
