import { NextResponse } from 'next/server'

import { getProjectMemoryGraph } from '@/server/project-memory-graph-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const memoryGraph = await getProjectMemoryGraph(id)
  return NextResponse.json({ memoryGraph })
}
