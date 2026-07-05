import { NextResponse } from 'next/server'

import { getLeadershipSummary } from '@/server/leadership-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  try {
    const summary = await getLeadershipSummary(id)
    return NextResponse.json({ summary, snapshot: summary })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const status = /Project not found/i.test(message) ? 404 : 500
    return NextResponse.json({ error: message }, { status })
  }
}
