import { NextResponse } from 'next/server'
import { z } from 'zod'

import { listToolInvocationsByProject } from '@/server/tool-invocation-service'

export const runtime = 'nodejs'

const QuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
})

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const parsed = QuerySchema.safeParse(Object.fromEntries(new URL(_req.url).searchParams.entries()))
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: `Invalid query: ${parsed.error.message}` }, { status: 400 })
  }

  const invocations = await listToolInvocationsByProject(id, parsed.data.limit ?? 50)
  return NextResponse.json({ ok: true, value: invocations })
}
