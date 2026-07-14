import { NextResponse } from 'next/server'

import {
  FederationPartnerCreateSchema,
  parseFederationScopeFromRequest,
  requireFederationEnabled,
  requireFederationMutable,
} from '../_shared'
import { createFederationPartner, listFederationPartners } from '@/server/v8/federation'

export async function GET(request: Request) {
  const disabled = requireFederationEnabled()
  if (disabled) return disabled

  const scope = parseFederationScopeFromRequest(request)
  const view = await listFederationPartners(scope)
  return NextResponse.json({ summary: { total: view.total, active: view.active, approved: view.approved, revoked: view.revoked }, partners: view.partners })
}

export async function POST(request: Request) {
  const disabled = requireFederationEnabled()
  if (disabled) return disabled

  const body = await request.json().catch(() => null)
  const parsed = FederationPartnerCreateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const scope = parseFederationScopeFromRequest(request)
  const forbidden = requireFederationMutable(scope.role)
  if (forbidden) return forbidden

  const partner = await createFederationPartner(scope, parsed.data)
  return NextResponse.json({ partner }, { status: 201 })
}
