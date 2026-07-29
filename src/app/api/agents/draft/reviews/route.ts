import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { AgentConfigDraftSchema } from '@/server/agent-draft-schema'
import {
  AgentDraftReviewServiceError,
  listGlobalAgentDraftReviews,
  requestGlobalAgentDraftReview,
} from '@/server/agent-draft-review-service'
import { GlobalAgentDraftReviewRecordSchema } from '@/shared/roadmap-domain-contracts'

const GlobalDraftReviewStatusSchema = z.enum(['REQUESTED', 'APPROVED', 'REJECTED', 'EXECUTED', 'EXPIRED', 'CANCELLED'])

const RequestGlobalAgentDraftReviewBodySchema = z.object({
  requestedBy: z.string().trim().min(1).max(120),
  reason: z.string().trim().max(500).optional(),
  draft: AgentConfigDraftSchema,
})

export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  const limitRaw = url.searchParams.get('limit')
  const statusRaw = url.searchParams.get('status')
  const status = statusRaw ? GlobalDraftReviewStatusSchema.safeParse(statusRaw) : null
  if (status && !status.success) {
    return NextResponse.json({ error: 'Invalid global agent draft review status', issues: status.error.issues }, { status: 400 })
  }
  const limit = limitRaw ? Number.parseInt(limitRaw, 10) : undefined
  if (limitRaw && !Number.isFinite(limit)) {
    return NextResponse.json({ error: 'Invalid global agent draft review limit' }, { status: 400 })
  }

  const reviews = await listGlobalAgentDraftReviews({
    limit,
    status: status?.success ? status.data : undefined,
  })
  return NextResponse.json({
    reviews: reviews.map((review) => GlobalAgentDraftReviewRecordSchema.parse(review)),
  })
}

export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = RequestGlobalAgentDraftReviewBodySchema.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid global agent draft review request', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const result = await requestGlobalAgentDraftReview(parsed.data)
    return NextResponse.json({
      review: GlobalAgentDraftReviewRecordSchema.parse(result.review),
      created: result.created,
    })
  } catch (err) {
    if (err instanceof AgentDraftReviewServiceError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 400 })
    }
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
