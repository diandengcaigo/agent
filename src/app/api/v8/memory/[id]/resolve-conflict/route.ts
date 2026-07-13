import { NextResponse } from 'next/server'
import { z } from 'zod'

import { resolveConflict } from '@/server/v8/memory'

const ResolveBody = z.object({
  organizationId: z.string().min(1),
  decision: z.enum(['keep-current', 'supersede-current']),
  reason: z.string().min(1),
  createdBy: z.string().min(1).default('local-user'),
  role: z.enum(['viewer', 'member', 'admin', 'owner']).default('member'),
})

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const raw = await req.json().catch(() => null)
  const parsed = ResolveBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  if (parsed.data.role !== 'admin' && parsed.data.role !== 'owner') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    const memory = resolveConflict(parsed.data.organizationId, id, parsed.data, parsed.data.role)
    return NextResponse.json({ memory })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed to resolve conflict' }, { status: 400 })
  }
}
