import { NextResponse } from 'next/server'

import {
  AuditServiceError,
  getAuditEvent,
  requireAuditEvent,
} from '@/server/audit-service'

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params

  try {
    const event = await requireAuditEvent(id)
    return NextResponse.json({ event })
  } catch (err) {
    if (err instanceof AuditServiceError && err.code === 'AUDIT_EVENT_NOT_FOUND') {
      return NextResponse.json({ error: 'Audit event not found' }, { status: 404 })
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to get audit event' },
      { status: 500 },
    )
  }
}
