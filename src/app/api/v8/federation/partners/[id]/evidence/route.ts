import { NextResponse } from 'next/server'

import { FederationEvidenceCreateSchema, parseFederationScopeFromRequest, requireFederationEnabled, requireFederationMutable } from '../../../_shared'
import { submitFederationPartnerEvidence } from '@/server/v8/federation'

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const disabled = requireFederationEnabled()
  if (disabled) return disabled

  const body = await request.json().catch(() => null)
  const parsed = FederationEvidenceCreateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const scope = parseFederationScopeFromRequest(request)
  const forbidden = requireFederationMutable(scope.role)
  if (forbidden) return forbidden

  const { id } = await context.params
  const evidence = await submitFederationPartnerEvidence(scope, id, parsed.data)
  return NextResponse.json({ evidence }, { status: 201 })
}
