import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  cancelFederatedExecutionInvocation,
  FederatedExecutionInvocationError,
} from '@/server/v9/federated-execution/federated-execution-command-service'

import {
  parseFederatedExecutionQueryFromRequest,
  requireFederatedExecutionEnabled,
} from '../../_shared'

const CancelBody = z.object({
  reason: z.string().optional(),
  actorId: z.string().min(1),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function POST(request: Request, ctx: RouteContext) {
  const query = parseFederatedExecutionQueryFromRequest(request)
  const disabled = requireFederatedExecutionEnabled({
    v8Federation: query.v8Federation ?? null,
    v9FederatedExecution: query.v9FederatedExecution ?? null,
  })
  if (disabled) return disabled

  const body = CancelBody.safeParse(await request.json().catch(() => null))
  if (!body.success) {
    return NextResponse.json({ error: 'Invalid execution cancel body', issues: body.error.issues }, { status: 400 })
  }

  const { id } = await ctx.params
  try {
    const execution = await cancelFederatedExecutionInvocation({
      executionId: id,
      reason: body.data.reason,
      actorId: body.data.actorId,
    })
    return NextResponse.json({ execution })
  } catch (error) {
    if (error instanceof FederatedExecutionInvocationError) {
      const status = error.code === 'EXECUTION_NOT_FOUND' ? 404 : 409
      return NextResponse.json({ error: error.code }, { status })
    }
    throw error
  }
}
