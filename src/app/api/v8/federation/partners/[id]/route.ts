import { NextResponse } from 'next/server'

import { FederationPartnerPatchSchema, parseFederationScopeFromRequest, requireFederationEnabled, requireFederationMutable } from '../../_shared'
import { getFederationPartnerView, updateFederationPartner } from '@/server/v8/federation'

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const disabled = requireFederationEnabled()
  if (disabled) return disabled

  const { id } = await context.params
  const scope = parseFederationScopeFromRequest(request)
  const partner = await getFederationPartnerView(scope, id)
  if (!partner) {
    return NextResponse.json({ error: `Federation partner not found: ${id}` }, { status: 404 })
  }
  return NextResponse.json({ partner })
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const disabled = requireFederationEnabled()
  if (disabled) return disabled

  const body = await request.json().catch(() => null)
  const parsed = FederationPartnerPatchSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const scope = parseFederationScopeFromRequest(request)
  const forbidden = requireFederationMutable(scope.role)
  if (forbidden) return forbidden

  const { id } = await context.params
  if (parsed.data.id !== id) {
    return NextResponse.json({ error: 'Route id does not match body id' }, { status: 400 })
  }

  const partner = await updateFederationPartner(scope, parsed.data)
  return NextResponse.json({ partner })
}
