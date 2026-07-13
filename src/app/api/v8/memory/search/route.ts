import { NextResponse } from 'next/server'
import { z } from 'zod'

import { searchMemories } from '@/server/v8/memory'

const SearchBody = z.object({
  organizationId: z.string().min(1),
  query: z.string().optional(),
  role: z.enum(['viewer', 'member', 'admin', 'owner']).default('member'),
  limit: z.number().int().positive().max(25).optional(),
})

export async function POST(req: Request) {
  const raw = await req.json().catch(() => null)
  const parsed = SearchBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const results = searchMemories(parsed.data)
  return NextResponse.json({ results })
}
