import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  createProjectApproval,
  listProjectApprovals,
  PaacApprovalServiceError,
} from '@/server/paac-approval-service'

const CreateApprovalBody = z.object({
  taskId: z.string().min(1).optional().nullable(),
  riskLevel: z.enum(['low', 'medium', 'high']),
  request: z.record(z.string(), z.unknown()),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const approvals = await listProjectApprovals(id)
  return NextResponse.json({ approvals })
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const body = CreateApprovalBody.safeParse(await req.json().catch(() => null))
  if (!body.success) {
    return NextResponse.json({ error: 'Invalid project approval body' }, { status: 400 })
  }

  try {
    const approval = await createProjectApproval({ projectId: id, ...body.data })
    return NextResponse.json({ approval }, { status: 201 })
  } catch (err) {
    if (err instanceof PaacApprovalServiceError) {
      return NextResponse.json(
        { error: err.code },
        {
          status:
            err.code === 'PAAC_APPROVAL_PROJECT_NOT_FOUND'
              ? 404
              : err.code === 'PAAC_APPROVAL_VERSION_CONFLICT'
                ? 409
                : err.code === 'PAAC_APPROVAL_INVALID_INPUT'
                  ? 400
                  : 500,
        },
      )
    }
    console.error('[projects/approvals] failed to create approval', err)
    return NextResponse.json({ error: 'Failed to create project approval' }, { status: 500 })
  }
}
