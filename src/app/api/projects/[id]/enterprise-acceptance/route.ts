import { NextResponse } from 'next/server'

import { runPaacEnterpriseAcceptance } from '@/server/paac-enterprise-acceptance'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params
  const url = new URL(request.url)
  const deploymentProfile = parseDeploymentProfile(url.searchParams.get('profile'))
  const releaseId = url.searchParams.get('releaseId')?.trim() || `paac:${id}`

  try {
    const run = await runPaacEnterpriseAcceptance({
      projectId: id,
      releaseId,
      deploymentProfile,
    })
    return NextResponse.json({ run })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const status = /PAAC project not found/i.test(message) ? 404 : 500
    return NextResponse.json({ error: message }, { status })
  }
}

function parseDeploymentProfile(value: string | null): 'team' | 'enterprise' | 'regulated' {
  if (value === 'team' || value === 'regulated') return value
  return 'enterprise'
}
