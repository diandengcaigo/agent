import { NextResponse } from 'next/server'

import { FederationBoundaryTestSchema, parseFederationScopeFromRequest, requireFederationBoundaryEnforcementEnabled, requireFederationMutable } from '../../../_shared'
import { getFederationPartnerView, testFederationBoundary } from '@/server/v8/federation'

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const disabled = requireFederationBoundaryEnforcementEnabled()
  if (disabled) return disabled

  const body = await request.json().catch(() => null)
  const parsed = FederationBoundaryTestSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const scope = parseFederationScopeFromRequest(request)
  const forbidden = requireFederationMutable(scope.role)
  if (forbidden) return forbidden

  const { id } = await context.params
  const partner = await getFederationPartnerView(scope, id)
  if (!partner) {
    return NextResponse.json({ error: `Federation partner not found: ${id}` }, { status: 404 })
  }

  const verification = testFederationBoundary(partner)
  return NextResponse.json({ scenario: parsed.data.scenario, verification })
}
