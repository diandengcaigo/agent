import { NextResponse } from 'next/server'

import { getSimulationResults } from '@/server/v8/simulation'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const url = new URL(req.url)
  const organizationId = req.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user'
  const { id } = await params
  const result = await getSimulationResults(id, organizationId)
  if (!result) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return NextResponse.json({ result })
}

