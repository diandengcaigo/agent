import { NextResponse } from 'next/server'

import { parseFederationScopeFromRequest, requireFederationEvidencePackageEnabled, requireFederationMutable } from '../../../_shared'
import { buildPartnerEvidencePackage } from '@/server/v8/federation'

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const disabled = requireFederationEvidencePackageEnabled()
  if (disabled) return disabled

  const scope = parseFederationScopeFromRequest(request)
  const forbidden = requireFederationMutable(scope.role)
  if (forbidden) return forbidden

  const { id } = await context.params
  const packageBody = await buildPartnerEvidencePackage(scope, id)
  return NextResponse.json({ package: packageBody })
}
