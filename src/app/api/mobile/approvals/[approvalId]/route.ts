import { type NextRequest } from 'next/server'
import { eq } from 'drizzle-orm'
import { z } from 'zod'

import { mobileJson, mobileOptions } from '@/server/mobile-cors'
import { requireMobileAuth } from '@/server/mobile-auth'
import {
  PaacApprovalServiceError,
  resolveProjectApproval,
} from '@/server/paac-approval-service'
import { db, schema } from '@/db/client'

export const OPTIONS = mobileOptions

const BodySchema = z.object({
  action: z.enum(['approve', 'reject']),
  resolvedBy: z.string().min(1).optional(),
  decisionReason: z.string().optional().nullable(),
})

interface RouteContext {
  params: Promise<{ approvalId: string }>
}

export async function POST(req: NextRequest, ctx: RouteContext) {
  const authError = requireMobileAuth(req)
  if (authError) return authError

  const { approvalId } = await ctx.params
  const body = BodySchema.safeParse(await req.json().catch(() => null))
  if (!body.success) {
    return mobileJson(req, { error: 'Invalid mobile approval body' }, { status: 400 })
  }

  const current = await db.query.projectApprovals.findFirst({
    where: eq(schema.projectApprovals.id, approvalId),
  })
  if (!current) {
    return mobileJson(req, { error: 'Approval not found' }, { status: 404 })
  }

  try {
    const approval = await resolveProjectApproval(approvalId, {
      expectedVersion: current.version,
      status: body.data.action === 'approve' ? 'APPROVED' : 'REJECTED',
      resolvedBy: body.data.resolvedBy ?? 'mobile-companion',
      decisionReason: body.data.decisionReason ?? null,
    })
    return mobileJson(req, { approval })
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
      return mobileJson(req, { error: err.code }, { status })
    }
    console.error('[mobile/approvals] failed to resolve approval', err)
    return mobileJson(req, { error: 'Failed to resolve mobile approval' }, { status: 500 })
  }
}
