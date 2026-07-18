import { NextResponse } from 'next/server'

import { getProjectCapabilityIndex } from '@/server/project-capability-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const capabilityIndex = await getProjectCapabilityIndex(id)
  return NextResponse.json({ capabilityIndex })
}
