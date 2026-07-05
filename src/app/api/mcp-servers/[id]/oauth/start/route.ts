import { NextRequest, NextResponse } from 'next/server'

import { statusForErrorMessage } from '@/server/api-error'
import { startBrowserOAuthForServer } from '@/server/mcp-oauth'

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
    return NextResponse.json({ error: message }, { status: statusForErrorMessage(message) })
  }
}
