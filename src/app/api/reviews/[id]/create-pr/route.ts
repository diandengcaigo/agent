import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import {
  createReviewBranch,
  GitReviewServiceError,
} from '@/server/github-pr-service'
import {
  getReview,
  mergeReview,
  ReviewResultServiceError,
} from '@/server/review-result-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

const Body = z.object({
  branchName: z.string().min(1),
  commitMessage: z.string().optional(),
  baseBranch: z.string().optional(),
})

export async function POST(req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  const raw = await req.json().catch(() => null)
  const parsed = Body.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    // 1. Load the review to get projectId and taskId
    let review
    try {
      review = await getReview(id)
    } catch {
      return NextResponse.json({ error: `Review not found: ${id}` }, { status: 404 })
    }

    // 2. Create the git branch and commit
    const prResult = await createReviewBranch({
      reviewId: id,
      projectId: review.projectId,
      taskId: review.taskId,
      branchName: parsed.data.branchName,
      baseBranch: parsed.data.baseBranch,
      commitMessage: parsed.data.commitMessage,
    })

    // 3. Update review status to 'merged' on success
    if (prResult.status === 'created') {
      await mergeReview(id, 'system')
    }

    return NextResponse.json({ prResult })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      err instanceof GitReviewServiceError
        ? err.code === 'REVIEW_NOT_FOUND'
          ? 404
          : err.code === 'WORKSPACE_NOT_FOUND'
            ? 400
            : err.code === 'GIT_BRANCH_EXISTS'
              ? 409
              : 500
        : err instanceof ReviewResultServiceError
          ? err.code === 'REVIEW_NOT_FOUND'
            ? 404
            : err.code === 'REVIEW_ALREADY_DECIDED'
              ? 409
              : 500
          : 500
    return NextResponse.json({ error: message }, { status })
  }
}
