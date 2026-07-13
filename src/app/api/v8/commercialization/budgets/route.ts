import { NextResponse } from 'next/server'

import { createCommercialBudget, getCommercializationView } from '@/server/v8/commercialization'

import {
  CommercializationBudgetCreateSchema,
  parseCommercializationScopeFromRequest,
  requireCommercializationEnabled,
  requireCommercializationWritesEnabled,
} from '../_shared'

export async function GET(request: Request) {
  const disabled = requireCommercializationEnabled()
  if (disabled) return disabled

  const scope = parseCommercializationScopeFromRequest(request)
  const view = await getCommercializationView(scope)
  return NextResponse.json({ budgets: view.budgets.budgets })
}

export async function POST(request: Request) {
  const disabled = requireCommercializationWritesEnabled()
  if (disabled) return disabled

  const raw = await request.json().catch(() => null)
  const parsed = CommercializationBudgetCreateSchema.safeParse(raw)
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
    const result = await createCommercialBudget(scope, parsed.data)
    return NextResponse.json({ budget: result.budget, auditEventId: result.auditEventId, evidenceRef: result.evidenceRef }, { status: 201 })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create budget' },
      { status: 500 },
    )
  }
}
