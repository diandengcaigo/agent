import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import {
  AgentDraftReviewServiceError,
  resolveGlobalAgentDraftReview,
} from '@/server/agent-draft-review-service'
import { GlobalAgentDraftReviewRecordSchema } from '@/shared/roadmap-domain-contracts'

const ResolveGlobalAgentDraftReviewBodySchema = z.object({
  expectedVersion: z.number().int().positive(),
  status: z.enum(['APPROVED', 'REJECTED', 'CANCELLED']),
  resolvedBy: z.string().trim().min(1).max(120),
  decisionReason: z.string().trim().max(500).optional().nullable(),
})

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const raw = await req.json().catch(() => null)
  const parsed = ResolveGlobalAgentDraftReviewBodySchema.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid global agent draft review resolution', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const review = await resolveGlobalAgentDraftReview(id, parsed.data)
    return NextResponse.json({ review: GlobalAgentDraftReviewRecordSchema.parse(review) })
  } catch (err) {
    if (err instanceof AgentDraftReviewServiceError) {
      const status = err.code === 'AGENT_DRAFT_REVIEW_NOT_FOUND' ? 404 : err.code === 'AGENT_DRAFT_REVIEW_VERSION_CONFLICT' ? 409 : 400
      return NextResponse.json({ error: err.message, code: err.code }, { status })
    }
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
