import { NextResponse } from 'next/server'

import { listProjectEvents, listProjectEventsAfter } from '@/server/paac-event-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const url = new URL(_req.url)
  const after = Number(url.searchParams.get('after') ?? '0')
  const limit = Number(url.searchParams.get('limit') ?? '500')
  const events = Number.isFinite(after) && after > 0 ? await listProjectEventsAfter(id, after, limit) : await listProjectEvents(id)
  return NextResponse.json({ events })
}
