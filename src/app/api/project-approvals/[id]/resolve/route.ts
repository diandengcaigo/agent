import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  PaacApprovalServiceError,
  resolveProjectApproval,
} from '@/server/paac-approval-service'

const ResolveApprovalBody = z.object({
  expectedVersion: z.number().int(),
  status: z.enum(['APPROVED', 'REJECTED', 'CANCELLED']),
  resolvedBy: z.string().min(1),
  decisionReason: z.string().optional().nullable(),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const body = ResolveApprovalBody.safeParse(await req.json().catch(() => null))
  if (!body.success) {
    return NextResponse.json({ error: 'Invalid approval resolution body' }, { status: 400 })
  }

  try {
    const approval = await resolveProjectApproval(id, body.data)
    return NextResponse.json({ approval })
  } catch (err) {
    if (err instanceof PaacApprovalServiceError) {
      const status =
        err.code === 'PAAC_APPROVAL_NOT_FOUND'
          ? 404
          : err.code === 'PAAC_APPROVAL_VERSION_CONFLICT'
            ? 409
            : err.code === 'PAAC_APPROVAL_INVALID_INPUT'
              ? 400
              : 500
      return NextResponse.json({ error: err.code }, { status })
    }
    console.error('[project-approvals/resolve] failed to resolve approval', err)
    return NextResponse.json({ error: 'Failed to resolve project approval' }, { status: 500 })
  }
}
