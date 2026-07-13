import { NextResponse } from 'next/server'
import { z } from 'zod'

import { reviseMemory } from '@/server/v8/memory'

const ReviseBody = z.object({
  organizationId: z.string().min(1),
  title: z.string().min(1).max(200).optional(),
  content: z.string().min(1).max(5000).optional(),
  sourceEvidenceRefs: z.array(z.string().min(1)).optional(),
  transformation: z.string().min(1),
  createdBy: z.string().min(1).default('local-user'),
  role: z.enum(['viewer', 'member', 'admin', 'owner']).default('member'),
})

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const raw = await req.json().catch(() => null)
  const parsed = ReviseBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const memory = reviseMemory(parsed.data.organizationId, id, parsed.data, parsed.data.role)
    return NextResponse.json({ memory })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed to revise memory' }, { status: 400 })
  }
}
