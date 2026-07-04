import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  ConversationMismatchError,
  pendingHandoffService,
  PendingHandoffNotFoundError,
  PendingHandoffVersionConflictError,
  SourceDispatchTaskNotFoundError,
} from '@/server/pending-handoff-service'
import { enqueueNativeDispatchTask } from '@/server/agent-runner'

interface RouteContext {
  params: Promise<{ id: string; handoffId: string }>
}

const BodySchema = z.object({
  action: z.enum(['approve', 'reject']),
  version: z.number().int().nonnegative(),
  resolvedToAgentId: z.string().min(1).optional(),
  pending: z.array(z.string().min(1)).optional(),
  acceptanceCriteria: z.array(z.string().min(1)).optional(),
  instructions: z.string().optional(),
  rejectionResolution: z.enum(['resume_source', 'request_input', 'cancel_source']).optional(),
  reason: z.string().optional(),
})

export async function PATCH(req: Request, ctx: RouteContext) {
  const { id, handoffId } = await ctx.params
  const raw = await req.json().catch(() => null)
  const body = BodySchema.safeParse(raw)
  if (!body.success) {
    return NextResponse.json({ error: 'Invalid body', issues: body.error.issues }, { status: 400 })
  }

  try {
    if (body.data.action === 'approve') {
      if (!body.data.resolvedToAgentId || !body.data.pending || !body.data.acceptanceCriteria) {
        return NextResponse.json(
          { error: 'resolvedToAgentId, pending, and acceptanceCriteria are required for approve' },
          { status: 400 },
        )
      }
      const result = await pendingHandoffService.approveAndDispatchPendingHandoff({
        conversationId: id,
        pendingHandoffId: handoffId,
        expectedVersion: body.data.version,
        resolvedToAgentId: body.data.resolvedToAgentId,
        editedDraft: {
          resolvedToAgentId: body.data.resolvedToAgentId,
          pending: body.data.pending,
          acceptanceCriteria: body.data.acceptanceCriteria,
          instructions: body.data.instructions ?? '',
        },
        resolvedBy: 'user',
      })
      if (result.dispatchTaskRowId) enqueueNativeDispatchTask(result.dispatchTaskRowId)
      return NextResponse.json({ ok: true, result })
    }

    const result = await pendingHandoffService.rejectPendingHandoff({
      conversationId: id,
      pendingHandoffId: handoffId,
      expectedVersion: body.data.version,
      resolvedBy: 'user',
      rejectionResolution: body.data.rejectionResolution ?? 'resume_source',
      reason: body.data.reason,
    })
    return NextResponse.json({ ok: true, result })
  } catch (error) {
    if (error instanceof PendingHandoffVersionConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 })
    }
    if (
      error instanceof PendingHandoffNotFoundError ||
      error instanceof ConversationMismatchError ||
      error instanceof SourceDispatchTaskNotFoundError
    ) {
      return NextResponse.json({ error: 'Pending handoff not found' }, { status: 404 })
    }
    throw error
  }
}
