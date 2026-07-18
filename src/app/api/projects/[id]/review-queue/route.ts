import { NextResponse } from 'next/server'

import { listProjectReviewQueue } from '@/server/project-review-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const reviewQueue = await listProjectReviewQueue(id)
  return NextResponse.json({ reviewQueue })
}
