import { z } from 'zod'
import { NextResponse } from 'next/server'

import { taskRouteError } from '@/server/project-task-route-errors'
import { ProjectReviewServiceError, resolveProjectReview } from '@/server/project-review-service'

const Body = z.object({
  decision: z.enum(['approved', 'rejected', 'needs_evidence']),
  reviewerId: z.string().min(1),
  comments: z.string().optional().nullable(),
})

interface RouteContext {
  params: Promise<{ id: string; reviewId: string }>
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id, reviewId } = await ctx.params
  const body = Body.safeParse(await req.json().catch(() => null))
  if (!body.success) {
    return taskRouteError('VALIDATION_ERROR', 'Invalid review resolution body', 400, { issues: body.error.flatten() })
  }

  try {
    const reviewQueueItem = await resolveProjectReview(id, reviewId, body.data)
    return NextResponse.json({ reviewQueueItem })
  } catch (err) {
    if (err instanceof ProjectReviewServiceError) {
      return taskRouteError(
        err.code === 'REVIEW_NOT_FOUND' ? 'NOT_FOUND' : 'VALIDATION_ERROR',
        err.message,
        err.code === 'REVIEW_NOT_FOUND' ? 404 : 400,
        { domainCode: err.code },
      )
    }
    const message = err instanceof Error ? err.message : 'Failed to resolve project review'
    return taskRouteError('UNKNOWN_ERROR', message, 500)
  }
}
