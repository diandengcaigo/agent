import { NextResponse } from 'next/server'

import {
  FederationBoundaryCreateSchema,
  parseFederationScopeFromRequest,
  requireFederationBoundaryEnforcementEnabled,
  requireFederationMutable,
} from '../../../_shared'
import { configureFederationBoundary } from '@/server/v8/federation'

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const disabled = requireFederationBoundaryEnforcementEnabled()
  if (disabled) return disabled

  const body = await request.json().catch(() => null)
  const parsed = FederationBoundaryCreateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const scope = parseFederationScopeFromRequest(request)
  const forbidden = requireFederationMutable(scope.role)
  if (forbidden) return forbidden

  const { id } = await context.params
  const boundary = await configureFederationBoundary(scope, id, parsed.data)
  return NextResponse.json({ boundary }, { status: 201 })
}
