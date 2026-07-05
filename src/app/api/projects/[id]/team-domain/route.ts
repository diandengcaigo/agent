import { NextResponse } from 'next/server'

import { getTeamDomainSummary } from '@/server/team-domain-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const summary = await getTeamDomainSummary(id)
  return NextResponse.json({ summary, snapshot: summary })
}
