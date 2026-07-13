import { NextResponse } from 'next/server'

import { createCommercialSettlement } from '@/server/v8/commercialization'

import {
  CommercializationSettlementCreateSchema,
  parseCommercializationScopeFromRequest,
  requireCommercializationEnabled,
  requireCommercializationWritesEnabled,
} from '../_shared'

export async function GET(request: Request) {
  const disabled = requireCommercializationEnabled()
  if (disabled) return disabled

  const scope = parseCommercializationScopeFromRequest(request)
  const view = await (await import('@/server/v8/commercialization')).getCommercializationView(scope)
  return NextResponse.json({ settlements: view.settlements })
}

export async function POST(request: Request) {
  const disabled = requireCommercializationWritesEnabled()
  if (disabled) return disabled

  const raw = await request.json().catch(() => null)
  const parsed = CommercializationSettlementCreateSchema.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const scope = {
      ...parseCommercializationScopeFromRequest(request),
      organizationId: parsed.data.organizationId ?? parseCommercializationScopeFromRequest(request).organizationId,
      projectId: parsed.data.projectId ?? parseCommercializationScopeFromRequest(request).projectId,
      role: parsed.data.role ?? parseCommercializationScopeFromRequest(request).role,
    }
    const result = await createCommercialSettlement(scope, parsed.data)
    return NextResponse.json({ settlement: result.settlement, auditEventId: result.auditEventId, evidenceRef: result.evidenceRef }, { status: 201 })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create settlement' },
      { status: 500 },
    )
  }
}
