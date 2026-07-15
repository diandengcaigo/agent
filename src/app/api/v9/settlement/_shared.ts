import { NextResponse } from 'next/server'
import { z } from 'zod'

import { getV8FeatureFlags } from '@/config/v8-features'
import { getV9FeatureFlags } from '@/config/v9-features'
import { resolvePartnerSettlementGateState, type PartnerSettlementGateOverrides } from '@/server/v9/partner-settlement'

const SettlementRole = z.enum(['viewer', 'member', 'admin', 'owner'])

const SettlementScopeSchema = z.object({
  organizationId: z.string().min(1),
  role: SettlementRole.default('member'),
})

const SettlementQuerySchema = z.object({
  query: z.string().trim().max(256).optional(),
  projectId: z.string().trim().max(128).optional(),
  partnerId: z.string().trim().max(128).optional(),
  settlementDraftId: z.string().trim().max(128).optional(),
  reputationSignalId: z.string().trim().max(128).optional(),
  renewalSignalId: z.string().trim().max(128).optional(),
  lifecycleFeedbackId: z.string().trim().max(128).optional(),
  v8Commercialization: z.string().trim().max(16).optional(),
  v8Federation: z.string().trim().max(16).optional(),
  v9PartnerSettlement: z.string().trim().max(16).optional(),
})

export interface PartnerSettlementScopeResolution {
  scope: PartnerSettlementScopeValue | null
  error: NextResponse | null
}

export function resolvePartnerSettlementScopeFromRequest(request: Request): PartnerSettlementScopeResolution {
  const url = new URL(request.url)
  return resolvePartnerSettlementScopeFromParts({
    headerOrganizationId: request.headers.get('x-org-id'),
    queryOrganizationId: url.searchParams.get('orgId'),
    headerRole: request.headers.get('x-org-role'),
    queryRole: url.searchParams.get('role'),
  })
}

export function resolvePartnerSettlementScopeFromParts(input: {
  headerOrganizationId?: string | null
  queryOrganizationId?: string | null
  headerRole?: string | null
  queryRole?: string | null
}): PartnerSettlementScopeResolution {
  const headerOrganizationId = normalizeScopeValue(input.headerOrganizationId)
  const queryOrganizationId = normalizeScopeValue(input.queryOrganizationId)
  if (headerOrganizationId && queryOrganizationId && headerOrganizationId !== queryOrganizationId) {
    return { scope: null, error: NextResponse.json({ error: 'Organization scope mismatch' }, { status: 403 }) }
  }

  const headerRole = normalizeScopeValue(input.headerRole)
  const queryRole = normalizeScopeValue(input.queryRole)
  if (headerRole && queryRole && headerRole !== queryRole) {
    return { scope: null, error: NextResponse.json({ error: 'Role scope mismatch' }, { status: 403 }) }
  }

  const parsed = SettlementScopeSchema.safeParse({
    organizationId: headerOrganizationId ?? queryOrganizationId ?? 'local-user',
    role: headerRole ?? queryRole ?? 'member',
  })
  if (!parsed.success) {
    return {
      scope: null,
      error: NextResponse.json({ error: 'Invalid settlement scope', issues: parsed.error.issues }, { status: 400 }),
    }
  }

  return { scope: parsed.data, error: null }
}

export function parsePartnerSettlementQueryFromRequest(request: Request) {
  const url = new URL(request.url)
  return SettlementQuerySchema.parse({
    query: url.searchParams.get('q') ?? undefined,
    projectId: url.searchParams.get('projectId') ?? undefined,
    partnerId: url.searchParams.get('partnerId') ?? undefined,
    settlementDraftId: url.searchParams.get('settlementDraftId') ?? undefined,
    reputationSignalId: url.searchParams.get('reputationSignalId') ?? undefined,
    renewalSignalId: url.searchParams.get('renewalSignalId') ?? undefined,
    lifecycleFeedbackId: url.searchParams.get('lifecycleFeedbackId') ?? undefined,
    v8Commercialization: url.searchParams.get('v8Commercialization') ?? undefined,
    v8Federation: url.searchParams.get('v8Federation') ?? undefined,
    v9PartnerSettlement: url.searchParams.get('v9PartnerSettlement') ?? undefined,
  })
}

export function requirePartnerSettlementEnabled(overrides?: PartnerSettlementGateOverrides) {
  const gate = resolvePartnerSettlementGateState(
    getV8FeatureFlags(),
    getV9FeatureFlags(),
    overrides,
  )
  if (!gate.v8CommercializationEnabled || !gate.v8FederationEnabled || !gate.v9PartnerSettlementEnabled) {
    return NextResponse.json({ error: 'Partner settlement projection is disabled' }, { status: 404 })
  }
  return null
}

export function handlePartnerSettlementRouteError(error: unknown) {
  if (error instanceof z.ZodError) {
    return NextResponse.json({ error: 'Invalid settlement request', issues: error.issues }, { status: 400 })
  }
  return NextResponse.json({ error: 'Partner settlement projection failed' }, { status: 500 })
}

export type PartnerSettlementRoleValue = z.infer<typeof SettlementRole>
export type PartnerSettlementScopeValue = z.infer<typeof SettlementScopeSchema>

function normalizeScopeValue(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}
