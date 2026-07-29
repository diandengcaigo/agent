import { NextResponse } from 'next/server'
import { z } from 'zod'

import { proposeProjectAgentGapDraft, ProjectCapabilityServiceError } from '@/server/project-capability-service'
import { AgentDraftRecordSchema } from '@/shared/roadmap-domain-contracts'

interface RouteContext {
  params: Promise<{ id: string }>
}

const ProposalBodySchema = AgentDraftRecordSchema.extend({
  createdAt: z.number().int().optional(),
  approvalState: z.enum(['draft', 'needs_user_approval', 'approved', 'rejected']).optional(),
})

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = ProposalBodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid agent gap proposal request', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const proposal = await proposeProjectAgentGapDraft(id, AgentDraftRecordSchema.parse(parsed.data))
    return NextResponse.json({ proposal })
  } catch (error) {
    if (
      error instanceof ProjectCapabilityServiceError &&
      (error.code === 'PROJECT_NOT_FOUND' || error.code === 'AGENT_GAP_NOT_FOUND' || error.code === 'AGENT_GAP_BLOCKED')
    ) {
      return NextResponse.json(
        { error: error.message },
        { status: error.code === 'PROJECT_NOT_FOUND' ? 404 : 409 },
      )
    }
    return NextResponse.json({ error: 'Failed to generate project agent gap proposal' }, { status: 500 })
  }
}
