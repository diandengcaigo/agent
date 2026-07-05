import { NextResponse } from 'next/server'

import {
  getReview,
  ReviewResultServiceError,
} from '@/server/review-result-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  try {
    const review = await getReview(id)
    return NextResponse.json({ review })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status = err instanceof ReviewResultServiceError && err.code === 'REVIEW_NOT_FOUND' ? 404 : 500
    return NextResponse.json({ error: message }, { status })
  }
}
