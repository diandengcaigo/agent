import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  AuditServiceError,
  listAuditEvents,
  requireAuditEvent,
} from '@/server/audit-service'

const ListQuerySchema = z.object({
  projectId: z.string().optional(),
  entityType: z.string().optional(),
  entityId: z.string().optional(),
  action: z.string().optional(),
  actorId: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  offset: z.coerce.number().int().min(0).optional(),
})

export async function GET(req: Request) {
  const url = new URL(req.url)
  const raw = Object.fromEntries(url.searchParams.entries())
  const parsed = ListQuerySchema.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid query parameters', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    const events = await listAuditEvents(parsed.data)
    return NextResponse.json({ events })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to list audit events' },
      { status: 500 },
    )
  }
}
