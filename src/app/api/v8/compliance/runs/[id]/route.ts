import { NextResponse } from 'next/server'

import { getComplianceRun } from '@/server/v8/compliance'

import { requireComplianceEnabled, resolveComplianceContext } from '../../_shared'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const disabled = requireComplianceEnabled()
  if (disabled) return disabled

  const { organizationId } = resolveComplianceContext(req)
  const { id } = await params
  const run = await getComplianceRun(id, organizationId)
  if (!run) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return NextResponse.json({ run })
}
