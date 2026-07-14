import { NextResponse } from 'next/server'

import { parseFederationScopeFromRequest, requireFederationEnabled, requireFederationMutable } from '../../../_shared'
import { getFederationPartnerLineage } from '@/server/v8/federation'

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const disabled = requireFederationEnabled()
  if (disabled) return disabled

  const scope = parseFederationScopeFromRequest(request)
  const forbidden = requireFederationMutable(scope.role)
  if (forbidden) return forbidden

  const { id } = await context.params
  const lineage = await getFederationPartnerLineage(scope, id)
  return NextResponse.json({ lineage })
}
