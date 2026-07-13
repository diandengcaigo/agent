import { NextResponse } from 'next/server'
import { z } from 'zod'

import { deleteMemory, getMemoryRecord, reviseMemory } from '@/server/v8/memory'

const PatchBody = z.object({
  organizationId: z.string().min(1),
  title: z.string().min(1).max(200).optional(),
  content: z.string().min(1).max(5000).optional(),
  sourceEvidenceRefs: z.array(z.string().min(1)).optional(),
  transformation: z.string().min(1).default('revision'),
  createdBy: z.string().min(1).default('local-user'),
  role: z.enum(['viewer', 'member', 'admin', 'owner']).default('member'),
})

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const url = new URL(req.url)
  const organizationId = req.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user'
  const role = normalizeRole(req.headers.get('x-org-role') ?? url.searchParams.get('role'))
  const memory = getMemoryRecord(organizationId, id, role)

  if (!memory) {
    return NextResponse.json({ error: `Memory record not found: ${id}` }, { status: 404 })
  }

  return NextResponse.json({ memory })
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const raw = await req.json().catch(() => null)
  const parsed = PatchBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  if (parsed.data.role === 'viewer') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    const memory = reviseMemory(parsed.data.organizationId, id, parsed.data, parsed.data.role)
    return NextResponse.json({ memory })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed to revise memory' }, { status: 400 })
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const url = new URL(req.url)
  const organizationId = req.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user'
  const role = normalizeRole(req.headers.get('x-org-role') ?? url.searchParams.get('role'))
  const actor = req.headers.get('x-user-id') ?? url.searchParams.get('actor') ?? 'local-user'

  if (role !== 'admin' && role !== 'owner') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    const memory = deleteMemory(organizationId, id, role, actor)
    return NextResponse.json({ memory })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed to delete memory' }, { status: 400 })
  }
}

function normalizeRole(value: string | null): 'viewer' | 'member' | 'admin' | 'owner' {
  if (value === 'viewer' || value === 'member' || value === 'admin' || value === 'owner') return value
  return 'member'
}
