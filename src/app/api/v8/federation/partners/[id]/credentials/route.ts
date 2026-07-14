import { NextResponse } from 'next/server'

import {
  FederationCredentialCreateSchema,
  parseFederationScopeFromRequest,
  requireFederationCredentialIssuanceEnabled,
  requireFederationMutable,
} from '../../../_shared'
import { issueFederationCredential } from '@/server/v8/federation'

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const disabled = requireFederationCredentialIssuanceEnabled()
  if (disabled) return disabled

  const body = await request.json().catch(() => null)
  const parsed = FederationCredentialCreateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const scope = parseFederationScopeFromRequest(request)
  const forbidden = requireFederationMutable(scope.role)
  if (forbidden) return forbidden

  const { id } = await context.params
  const credential = await issueFederationCredential(scope, id, parsed.data)
  return NextResponse.json({ credential }, { status: 201 })
}
