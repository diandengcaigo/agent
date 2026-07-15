import { NextResponse } from 'next/server'
import { z, ZodError } from 'zod'

import { getV8FeatureFlags } from '@/config/v8-features'
import { getV9FeatureFlags } from '@/config/v9-features'
import { resolveCostBoundaryGateState, type CostBoundaryGateOverrides } from '@/server/v9/cost'

const CostBoundaryRole = z.enum(['viewer', 'member', 'admin', 'owner'])

const CostBoundaryScopeSchema = z.object({
  organizationId: z.string().min(1),
  role: CostBoundaryRole.default('member'),
})

const CostBoundaryQuerySchema = z.object({
  query: z.string().trim().max(256).optional(),
  projectId: z.string().trim().max(128).optional(),
  executionId: z.string().trim().max(128).optional(),
  usageEventId: z.string().trim().max(128).optional(),
  budgetId: z.string().trim().max(128).optional(),
  attributionId: z.string().trim().max(128).optional(),
  lineageId: z.string().trim().max(128).optional(),
  v8Commercialization: z.string().trim().max(16).optional(),
  v9CostBoundary: z.string().trim().max(16).optional(),
})

export interface CostBoundaryScopeResolution {
  scope: CostBoundaryScopeValue | null
  error: NextResponse | null
}

export function resolveCostBoundaryScopeFromRequest(request: Request): CostBoundaryScopeResolution {
  const url = new URL(request.url)
  return resolveCostBoundaryScopeFromParts({
    headerOrganizationId: request.headers.get('x-org-id'),
    queryOrganizationId: url.searchParams.get('orgId'),
    headerRole: request.headers.get('x-org-role'),
    queryRole: url.searchParams.get('role'),
  })
}

export function resolveCostBoundaryScopeFromParts(input: {
  headerOrganizationId?: string | null
  queryOrganizationId?: string | null
  headerRole?: string | null
  queryRole?: string | null
}): CostBoundaryScopeResolution {
  const headerOrganizationId = normalizeScopeValue(input.headerOrganizationId)
  const queryOrganizationId = normalizeScopeValue(input.queryOrganizationId)
  if (headerOrganizationId && queryOrganizationId && headerOrganizationId !== queryOrganizationId) {
    return {
      scope: null,
      error: NextResponse.json({ error: 'Organization scope mismatch' }, { status: 403 }),
    }
  }

  const headerRole = normalizeScopeValue(input.headerRole)
  const queryRole = normalizeScopeValue(input.queryRole)
  if (headerRole && queryRole && headerRole !== queryRole) {
    return {
      scope: null,
      error: NextResponse.json({ error: 'Role scope mismatch' }, { status: 403 }),
    }
  }

  const parsed = CostBoundaryScopeSchema.safeParse({
    organizationId: headerOrganizationId ?? queryOrganizationId ?? 'local-user',
    role: headerRole ?? queryRole ?? 'member',
  })
  if (!parsed.success) {
    return {
      scope: null,
      error: NextResponse.json(
        { error: 'Invalid cost boundary scope', issues: parsed.error.issues },
        { status: 400 },
      ),
    }
  }

  return { scope: parsed.data, error: null }
}

export function parseCostBoundaryQueryFromRequest(request: Request) {
  const url = new URL(request.url)
  return CostBoundaryQuerySchema.parse({
    query: url.searchParams.get('q') ?? undefined,
    projectId: url.searchParams.get('projectId') ?? undefined,
    executionId: url.searchParams.get('executionId') ?? undefined,
    usageEventId: url.searchParams.get('usageEventId') ?? undefined,
    budgetId: url.searchParams.get('budgetId') ?? undefined,
    attributionId: url.searchParams.get('attributionId') ?? undefined,
    lineageId: url.searchParams.get('lineageId') ?? undefined,
    v8Commercialization: url.searchParams.get('v8Commercialization') ?? undefined,
    v9CostBoundary: url.searchParams.get('v9CostBoundary') ?? undefined,
  })
}

export function requireCostBoundaryEnabled(overrides?: CostBoundaryGateOverrides) {
  const gate = resolveCostBoundaryGateState(getV8FeatureFlags(), getV9FeatureFlags(), overrides)
  if (!gate.v8CommercializationEnabled || !gate.v9CostBoundaryEnabled) {
    return NextResponse.json({ error: 'Cost boundary projection is disabled' }, { status: 404 })
  }
  return null
}

export function handleCostBoundaryRouteError(error: unknown) {
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: 'Invalid cost boundary request', issues: error.issues },
      { status: 400 },
    )
  }
  return NextResponse.json({ error: 'Cost boundary projection failed' }, { status: 500 })
}

export type CostBoundaryRoleValue = z.infer<typeof CostBoundaryRole>
export type CostBoundaryScopeValue = z.infer<typeof CostBoundaryScopeSchema>

function normalizeScopeValue(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}
