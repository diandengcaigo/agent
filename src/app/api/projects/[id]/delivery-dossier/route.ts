import { NextResponse } from 'next/server'

import { runPaacDeliveryDossier, type PaacDeliveryDossierPlan } from '@/server/paac-delivery-dossier'

function parseProfile(value: string | null): PaacDeliveryDossierPlan['deploymentProfile'] {
  if (value === 'regulated' || value === 'enterprise') return value
  return 'team'
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params
  const url = new URL(request.url)
  const releaseId = url.searchParams.get('releaseId') ?? 'v6.1'
  const deploymentProfile = parseProfile(url.searchParams.get('profile'))
  try {
    const run = await runPaacDeliveryDossier({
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
