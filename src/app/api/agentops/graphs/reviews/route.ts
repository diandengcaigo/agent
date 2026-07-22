import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  GraphRuntimeGateServiceError,
  requestGraphDraftReview,
} from '@/server/graph-runtime-gate-service'

export const runtime = 'nodejs'

const RequestGraphDraftReviewBody = z.object({
  projectId: z.string().min(1),
  requestedBy: z.string().min(1).default('operator'),
  sourceEventId: z.string().optional().nullable(),
  reason: z.string().optional().nullable(),
  idempotencyKey: z.string().optional().nullable(),
})

export async function POST(req: Request) {
  const body = RequestGraphDraftReviewBody.safeParse(await req.json().catch(() => null))
  if (!body.success) {
    return NextResponse.json({ error: 'Invalid graph draft review request', issues: body.error.issues }, { status: 400 })
  }

  try {
    const result = await requestGraphDraftReview(body.data)
    return NextResponse.json(result, { status: result.created ? 201 : 200 })
  } catch (err) {
    if (err instanceof GraphRuntimeGateServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        {
          status:
            err.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND' ||
            err.code === 'GRAPH_RUNTIME_DRAFT_NOT_FOUND' ||
            err.code === 'GRAPH_RUNTIME_SAVED_DRAFT_NOT_FOUND'
              ? 404
              : 400,
        },
      )
    }
    return NextResponse.json({ error: 'Failed to request graph draft review' }, { status: 500 })
  }
}
