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
    const usageEvent = snapshot.usageEvents.find((item) => item.id === id || item.executionId === id)
    if (!usageEvent) {
      return NextResponse.json({ error: 'Usage event not found' }, { status: 404 })
    }
    return NextResponse.json({ usageEvent })
  } catch (error) {
    return handleCostBoundaryRouteError(error)
  }
}
