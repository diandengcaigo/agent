import { NextResponse } from 'next/server'

import { listProjectEvents } from '@/server/paac-event-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const events = await listProjectEvents(id)
  return NextResponse.json({ events })
}
