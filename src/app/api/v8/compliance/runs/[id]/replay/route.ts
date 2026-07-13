import { NextResponse } from 'next/server'
import { z } from 'zod'

import { replayComplianceRun } from '@/server/v8/compliance'

import { requireComplianceEnabled, resolveComplianceContext, requireNonViewer } from '../../../_shared'

const ReplayBody = z.object({
  createdBy: z.string().min(1).optional(),
})

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const disabled = requireComplianceEnabled()
  if (disabled) return disabled

  const { role, organizationId } = resolveComplianceContext(req)
  const forbidden = requireNonViewer(role)
  if (forbidden) return forbidden

  const raw = await req.json().catch(() => null)
  const parsed = ReplayBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const { id } = await params
  const replay = await replayComplianceRun(id, organizationId, parsed.data.createdBy)
  if (!replay) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return NextResponse.json({ replay }, { status: 201 })
}
