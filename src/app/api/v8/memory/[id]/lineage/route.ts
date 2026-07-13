import { NextResponse } from 'next/server'

import { getMemoryLineage } from '@/server/v8/memory'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const url = new URL(req.url)
  const organizationId = req.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user'
  const role = normalizeRole(req.headers.get('x-org-role') ?? url.searchParams.get('role'))
  const lineage = getMemoryLineage(organizationId, id, role)

  if (lineage.length === 0) {
    return NextResponse.json({ error: `Memory lineage not found: ${id}` }, { status: 404 })
  }

  return NextResponse.json({ lineage })
}

function normalizeRole(value: string | null): 'viewer' | 'member' | 'admin' | 'owner' {
  if (value === 'viewer' || value === 'member' || value === 'admin' || value === 'owner') return value
  return 'member'
}
