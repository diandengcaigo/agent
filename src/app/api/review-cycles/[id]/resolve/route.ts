import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { ReviewServiceError, resolveReview } from '@/server/review-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

const ResolveBody = z.object({
  resolution: z.enum(['approved', 'rejected']),
})

/** POST /api/review-cycles/:id/resolve — Approve or reject a completed review */
export async function POST(req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params

  const raw = await req.json().catch(() => null)
  const parsed = ResolveBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid body', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    const cycle = await resolveReview(id, parsed.data.resolution)
    return NextResponse.json({ cycle })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[review-cycles] resolve POST error:', message)
    if (err instanceof ReviewServiceError) {
      if (err.code === 'REVIEW_CYCLE_NOT_FOUND') {
        return NextResponse.json({ error: message }, { status: 404 })
      }
      if (err.code === 'REVIEW_CYCLE_RESOLVE_INVALID_STATUS') {
        return NextResponse.json({ error: message }, { status: 409 })
      }
    }
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
