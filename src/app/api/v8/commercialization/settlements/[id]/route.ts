import { NextResponse } from 'next/server'

import { patchCommercialSettlement } from '@/server/v8/commercialization'

import {
  CommercializationSettlementPatchSchema,
  parseCommercializationScopeFromRequest,
  requireCommercializationWritesEnabled,
} from '../../_shared'

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const disabled = requireCommercializationWritesEnabled()
  if (disabled) return disabled

  const { id } = await ctx.params
  const raw = await request.json().catch(() => null)
  const parsed = CommercializationSettlementPatchSchema.safeParse({ ...(raw as Record<string, unknown>), id })
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const baseScope = parseCommercializationScopeFromRequest(request)
    const scope = {
      ...baseScope,
      organizationId: parsed.data.organizationId ?? baseScope.organizationId,
      projectId: parsed.data.projectId ?? baseScope.projectId,
      role: parsed.data.role ?? baseScope.role,
    }
    const result = await patchCommercialSettlement(scope, parsed.data)
    return NextResponse.json({ settlement: result.settlement, auditEventId: result.auditEventId, evidenceRef: result.evidenceRef })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update settlement' },
      { status: 500 },
    )
  }
}
