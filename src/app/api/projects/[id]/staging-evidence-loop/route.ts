import { NextResponse } from 'next/server'

import { runPaacStagingEvidenceLoop } from '@/server/paac-staging-evidence-loop'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params
  const url = new URL(request.url)
  const deploymentProfile = parseDeploymentProfile(url.searchParams.get('profile'))
  const releaseId = url.searchParams.get('releaseId')?.trim() || `paac:${id}:staging`
  const stagingUrl = url.searchParams.get('stagingUrl')?.trim() || undefined
  const buildId = url.searchParams.get('buildId')?.trim() || undefined

  try {
    const run = await runPaacStagingEvidenceLoop({
      projectId: id,
      releaseId,
      deploymentProfile,
      stagingUrl,
      buildId,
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
