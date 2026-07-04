import { NextResponse } from 'next/server'
import { z } from 'zod'

import { AppError } from '@/server/app-error'
import { releaseRunReview, takeoverRunReview, getPaacRunReviewSummary } from '@/server/paac-run-review'

const BodySchema = z.object({
  action: z.enum(['takeover', 'release']),
  ownerId: z.string().min(1).optional(),
})

interface RouteContext {
  params: Promise<{ runId: string }>
}

export async function GET(_request: Request, ctx: RouteContext): Promise<Response> {
  const { runId } = await ctx.params
  try {
    return NextResponse.json(await getPaacRunReviewSummary(runId))
  } catch (error) {
    return runReviewErrorResponse(error, 'Failed to load run review summary')
  }
}

export async function POST(request: Request, ctx: RouteContext): Promise<Response> {
  const { runId } = await ctx.params
  const parsed = BodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid run review body', issues: parsed.error.issues }, { status: 400 })
  }

  const ownerId = parsed.data.ownerId?.trim() || 'operator'

  try {
    const summary =
      parsed.data.action === 'takeover'
        ? await takeoverRunReview(runId, ownerId)
        : await releaseRunReview(runId, ownerId)
    return NextResponse.json({ summary })
  } catch (error) {
    return runReviewErrorResponse(error, 'Failed to update run review')
  }
}

function runReviewErrorResponse(error: unknown, fallback: string): Response {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
  }
  if (error instanceof Error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ error: fallback }, { status: 500 })
}
