import { NextResponse } from 'next/server'
import { z } from 'zod'

import { listProjectEventOutbox, listProjectEventOutboxAfter } from '@/server/paac-event-service'

export const runtime = 'nodejs'

const QuerySchema = z.object({
  after: z.coerce.number().int().min(0).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
})

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const parsed = QuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams.entries()))
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: `Invalid query: ${parsed.error.message}` }, { status: 400 })
  }

  const { after, limit } = parsed.data
  const value =
    after && after > 0
      ? await listProjectEventOutboxAfter(id, after, limit ?? 100)
      : await listProjectEventOutbox(id, limit ?? 100)
  return NextResponse.json({ ok: true, value })
}
