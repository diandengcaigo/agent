import { NextResponse } from 'next/server'
import { z } from 'zod'

import { getV8FeatureFlags } from '@/config/v8-features'
import { getV9FeatureFlags } from '@/config/v9-features'
import { resolveSupplyChainGateState, type SupplyChainGateOverrides } from '@/server/v9/supply-chain/supply-chain-gate'

const SupplyChainRole = z.enum(['viewer', 'member', 'admin', 'owner'])

const SupplyChainScopeSchema = z.object({
  organizationId: z.string().min(1),
  role: SupplyChainRole.default('member'),
})

const SupplyChainQuerySchema = z.object({
  query: z.string().trim().max(256).optional(),
  partnerId: z.string().trim().max(128).optional(),
  capabilityId: z.string().trim().max(128).optional(),
  partnerStatus: z.string().trim().max(32).optional(),
  capabilityType: z.string().trim().max(32).optional(),
  lifecycleStatus: z.string().trim().max(32).optional(),
  visibility: z.string().trim().max(32).optional(),
  trustStatus: z.string().trim().max(32).optional(),
  publishEligibility: z.string().trim().max(32).optional(),
  installEligibility: z.string().trim().max(32).optional(),
  invokeEligibility: z.string().trim().max(64).optional(),
  v8Federation: z.string().trim().max(16).optional(),
  v9CapabilitySupplyChain: z.string().trim().max(16).optional(),
})

export function parseSupplyChainScopeFromRequest(request: Request) {
  const url = new URL(request.url)
  return SupplyChainScopeSchema.parse({
    organizationId: request.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user',
    role: request.headers.get('x-org-role') ?? url.searchParams.get('role') ?? 'member',
  })
}

export function parseSupplyChainQueryFromRequest(request: Request) {
  const url = new URL(request.url)
  return SupplyChainQuerySchema.parse({
    query: url.searchParams.get('q') ?? undefined,
    partnerId: url.searchParams.get('partnerId') ?? undefined,
    capabilityId: url.searchParams.get('capabilityId') ?? undefined,
    partnerStatus: url.searchParams.get('partnerStatus') ?? undefined,
    capabilityType: url.searchParams.get('capabilityType') ?? undefined,
    lifecycleStatus: url.searchParams.get('lifecycleStatus') ?? undefined,
    visibility: url.searchParams.get('visibility') ?? undefined,
    trustStatus: url.searchParams.get('trustStatus') ?? undefined,
    publishEligibility: url.searchParams.get('publishEligibility') ?? undefined,
    installEligibility: url.searchParams.get('installEligibility') ?? undefined,
    invokeEligibility: url.searchParams.get('invokeEligibility') ?? undefined,
    v8Federation: url.searchParams.get('v8Federation') ?? undefined,
    v9CapabilitySupplyChain: url.searchParams.get('v9CapabilitySupplyChain') ?? undefined,
  })
}

export function requireSupplyChainEnabled(overrides?: SupplyChainGateOverrides) {
  const gate = resolveSupplyChainGateState(getV8FeatureFlags(), getV9FeatureFlags(), overrides)
  if (!gate.v8FederationEnabled || !gate.v9CapabilitySupplyChainEnabled) {
    return NextResponse.json({ error: 'Capability supply chain projection is disabled' }, { status: 404 })
  }
  return null
}

export type SupplyChainRoleValue = z.infer<typeof SupplyChainRole>
