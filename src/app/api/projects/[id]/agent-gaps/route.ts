import { NextResponse } from 'next/server'

import { listProjectAgentGaps, ProjectCapabilityServiceError } from '@/server/project-capability-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  try {
    const gaps = await listProjectAgentGaps(id)
    return NextResponse.json({ gaps })
  } catch (error) {
    if (error instanceof ProjectCapabilityServiceError && error.code === 'PROJECT_NOT_FOUND') {
      return NextResponse.json({ error: error.message }, { status: 404 })
    }
    return NextResponse.json({ error: 'Failed to list project agent gaps' }, { status: 500 })
  }
}
