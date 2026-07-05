import { NextRequest, NextResponse } from 'next/server'

import {
  ReviewServiceError,
  assignReviewer,
  executeReview,
  getReviewCycle,
} from '@/server/review-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

/** GET /api/review-cycles/:id — Get review cycle detail */
export async function GET(_req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params

  try {
    const cycle = await getReviewCycle(id)
    return NextResponse.json({ cycle })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[review-cycles] GET detail error:', message)
    const status = /Review cycle not found/i.test(message) ? 404 : 500
    return NextResponse.json({ error: message }, { status })
  }
}

/** POST /api/review-cycles/:id — Execute a review (assign + run) */
export async function POST(_req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params

  try {
    // Auto-assign reviewer if not set, then execute
    const assigned = await assignReviewer(id)
    const cycle = await executeReview(assigned.id)
    return NextResponse.json({ cycle }, { status: 200 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[review-cycles] POST execute error:', message)
    const status =
      /Review cycle not found/i.test(message) ||
      /Reviewer agent not found/i.test(message) ||
      /Conversation not found/i.test(message) ||
      /Agent not found/i.test(message)
        ? 404
        : /must be completed/i.test(message) || /not pending/i.test(message)
          ? 400
          : 500
    return NextResponse.json({ error: message }, { status })
  }
}
