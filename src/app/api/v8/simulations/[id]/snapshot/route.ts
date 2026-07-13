import { NextResponse } from 'next/server'

import { recaptureSimulationSnapshot } from '@/server/v8/simulation'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const url = new URL(req.url)
  const organizationId = req.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user'
  const { id } = await params
  const scenario = await recaptureSimulationSnapshot(id, organizationId)
  if (!scenario) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return NextResponse.json({ scenario })
}

