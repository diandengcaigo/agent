import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  ProjectCapabilityServiceError,
  requestProjectAgentGapReview,
} from '@/server/project-capability-service'
import { AgentDraftRecordSchema } from '@/shared/roadmap-domain-contracts'

interface RouteContext {
  params: Promise<{ id: string }>
}

const RequestBodySchema = z.object({
  requestedBy: z.string().min(1).default('operator'),
  reason: z.string().optional().nullable(),
  proposal: AgentDraftRecordSchema,
})

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = RequestBodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid agent gap review request', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const result = await requestProjectAgentGapReview({
      projectId: id,
      requestedBy: parsed.data.requestedBy,
      proposal: parsed.data.proposal,
      reason: parsed.data.reason,
    })
    return NextResponse.json(result, { status: result.created ? 201 : 200 })
  } catch (error) {
    if (error instanceof ProjectCapabilityServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        {
          status:
            error.code === 'PROJECT_NOT_FOUND' || error.code === 'AGENT_GAP_NOT_FOUND'
              ? 404
              : 400,
        },
      )
    }
    return NextResponse.json({ error: 'Failed to request agent gap review' }, { status: 500 })
  }
}
