import { NextResponse } from 'next/server'

import { parseFederationScopeFromRequest, requireFederationEnabled, requireFederationMutable } from '../../../_shared'
import { suspendFederationPartner } from '@/server/v8/federation'

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const disabled = requireFederationEnabled()
  if (disabled) return disabled

  const scope = parseFederationScopeFromRequest(request)
  const forbidden = requireFederationMutable(scope.role)
  if (forbidden) return forbidden

  const { id } = await context.params
  const partner = await suspendFederationPartner(scope, id)
  return NextResponse.json({ partner })
}
