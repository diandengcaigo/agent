import { NextResponse } from 'next/server'

import { getCostBoundarySnapshot } from '@/server/v9/cost'

import {
  handleCostBoundaryRouteError,
  parseCostBoundaryQueryFromRequest,
  requireCostBoundaryEnabled,
  resolveCostBoundaryScopeFromRequest,
} from '../_shared'

export async function GET(request: Request) {
  try {
    const query = parseCostBoundaryQueryFromRequest(request)
    const disabled = requireCostBoundaryEnabled({
      v8Commercialization: query.v8Commercialization ?? null,
      v9CostBoundary: query.v9CostBoundary ?? null,
    })
    if (disabled) return disabled

    const scopeResolution = resolveCostBoundaryScopeFromRequest(request)
    if (scopeResolution.error || !scopeResolution.scope) return scopeResolution.error ?? NextResponse.json({ error: 'Invalid cost boundary scope' }, { status: 400 })
    const scope = scopeResolution.scope
    const snapshot = await getCostBoundarySnapshot(scope, query)
    return NextResponse.json({ budgetDecisions: snapshot.budgetDecisions, selectedBudgetDecision: snapshot.selectedBudgetDecision })
  } catch (error) {
    return handleCostBoundaryRouteError(error)
  }
}
