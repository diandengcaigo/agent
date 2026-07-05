import { NextRequest, NextResponse } from 'next/server'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  const target = new URL(req.url)
  // /api/paac/runs/:id/events -> /api/projects/:id/events
  target.pathname = `/api/projects/${encodeURIComponent(id)}/events`
  const res = await fetch(target.toString(), {
    headers: { 'content-type': 'application/json' },
  })
  const data = await res.json()
  return NextResponse.json(data, { status: res.status })
}
