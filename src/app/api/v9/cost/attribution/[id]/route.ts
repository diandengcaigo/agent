import { NextResponse } from 'next/server'

import { getCostBoundarySnapshot } from '@/server/v9/cost'

import {
  handleCostBoundaryRouteError,
  parseCostBoundaryQueryFromRequest,
  requireCostBoundaryEnabled,
  resolveCostBoundaryScopeFromRequest,
} from '../../_shared'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(request: Request, ctx: RouteContext) {
  try {
    const query = parseCostBoundaryQueryFromRequest(request)
    const disabled = requireCostBoundaryEnabled({
      v8Commercialization: query.v8Commercialization ?? null,
      v9CostBoundary: query.v9CostBoundary ?? null,
    })
    if (disabled) return disabled

    const { id } = await ctx.params
    const scopeResolution = resolveCostBoundaryScopeFromRequest(request)
    if (scopeResolution.error || !scopeResolution.scope) return scopeResolution.error ?? NextResponse.json({ error: 'Invalid cost boundary scope' }, { status: 400 })
    const scope = scopeResolution.scope
    const snapshot = await getCostBoundarySnapshot(scope, query)
    const attribution = snapshot.costAttributions.find((item) => item.id === id || item.costId === id)
    if (!attribution) {
      return NextResponse.json({ error: 'Cost attribution not found' }, { status: 404 })
    }
    return NextResponse.json({ attribution })
  } catch (error) {
    return handleCostBoundaryRouteError(error)
  }
}
