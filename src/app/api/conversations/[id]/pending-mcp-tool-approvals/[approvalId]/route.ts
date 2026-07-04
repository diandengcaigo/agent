import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import {
  PendingMcpToolApprovalError,
  pendingMcpToolApprovals,
} from '@/server/pending-mcp-tool-approvals'

interface RouteContext {
  params: Promise<{ id: string; approvalId: string }>
}

const Body = z.object({
  action: z.enum(['approve', 'reject']),
})

export async function POST(req: NextRequest, ctx: RouteContext) {
  const { id, approvalId } = await ctx.params
  const raw = await req.json().catch(() => null)
  const parsed = Body.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const existing = pendingMcpToolApprovals.get(approvalId)
  if (!existing || existing.conversationId !== id) {
    return NextResponse.json({ error: 'Pending MCP tool approval not found' }, { status: 404 })
  }

  try {
    if (parsed.data.action === 'approve') {
      pendingMcpToolApprovals.approve(approvalId)
    } else {
      pendingMcpToolApprovals.reject(approvalId)
    }
  } catch (err) {
    if (err instanceof PendingMcpToolApprovalError) {
      return NextResponse.json({ error: err.message }, { status: 404 })
    }
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
