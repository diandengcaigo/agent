/**
 * API endpoint for approving/rejecting a prompt mutation
 *
 * POST /api/self-improvement/mutations/[id]/approve
 *   - action='approve': 审批通过 → 应用变体
 *   - action='reject':  审批拒绝 → 记录拒绝
 */

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { PaacApprovalServiceError } from '@/server/paac/approvals'
import { mutationApprovalService as svc } from '@/server/self-improvement/mutation-approval-service'

// ─── Request body schema ────────────────────────────────────

const ResolveBody = z.object({
  action: z.enum(['approve', 'reject']),
  resolvedBy: z.string().min(1, 'resolvedBy is required'),
  decisionReason: z.string().optional(),
})

// ─── POST ───────────────────────────────────────────────────

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params

  const raw = await req.json().catch(() => null)
  const parsed = ResolveBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid body', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  const { action, resolvedBy, decisionReason } = parsed.data

  try {
    if (action === 'approve') {
      const result = await svc.onApproved(id, resolvedBy, decisionReason)
      return NextResponse.json({
        action: 'approved',
        approvalId: id,
        status: result.approval.status,
        message: 'Prompt mutation approved and applied',
      })
    }

    // action === 'reject'
    const approval = await svc.onRejected(id, resolvedBy, decisionReason ?? 'No reason provided')
    return NextResponse.json({
      action: 'rejected',
      approvalId: id,
      status: approval.status,
      message: 'Prompt mutation rejected',
    })
  } catch (err) {
    console.error(`[Mutation ${action}] Error:`, err)
    if (err instanceof PaacApprovalServiceError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 400 })
    }
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
