import { NextResponse } from 'next/server'

import { runPaacReleaseRun } from '@/server/paac-release-run'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params
  const url = new URL(request.url)
  const deploymentProfile = parseDeploymentProfile(url.searchParams.get('profile'))
  const releaseId = url.searchParams.get('releaseId')?.trim() || `paac:${id}:release`

  try {
    const run = await runPaacReleaseRun({
      projectId: id,
      releaseId,
      deploymentProfile,
    })
    return NextResponse.json({ run })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const status = /PAAC project not found/i.test(message) ? 404 : 500
    return NextResponse.json(
      { error: message },
      { status },
    )
  }
}

function parseDeploymentProfile(value: string | null): 'team' | 'enterprise' | 'regulated' {
  if (value === 'team' || value === 'regulated') return value
  return 'enterprise'
}
