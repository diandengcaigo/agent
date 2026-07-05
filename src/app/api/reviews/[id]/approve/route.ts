import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import {
  approveReview,
  ReviewResultServiceError,
} from '@/server/review-result-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

const Body = z.object({
  by: z.string().min(1),
})

export async function POST(req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  const raw = await req.json().catch(() => null)
  const parsed = Body.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const review = await approveReview(id, parsed.data.by)
    return NextResponse.json({ review })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      err instanceof ReviewResultServiceError
        ? err.code === 'REVIEW_NOT_FOUND'
          ? 404
          : err.code === 'REVIEW_ALREADY_DECIDED'
            ? 409
            : 500
        : 500
    return NextResponse.json({ error: message }, { status })
  }
}
