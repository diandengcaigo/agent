import { NextResponse } from 'next/server'
import { z } from 'zod'

import { getV8FeatureFlags } from '@/config/v8-features'
import { getV9FeatureFlags } from '@/config/v9-features'
import { resolveDirectoryGateState, type DirectoryGateOverrides } from '@/server/v9/directory/directory-gate'

const DirectoryRole = z.enum(['viewer', 'member', 'admin', 'owner'])

const DirectoryScopeSchema = z.object({
  organizationId: z.string().min(1),
  role: DirectoryRole.default('member'),
})

const DirectoryQuerySchema = z.object({
  query: z.string().trim().max(256).optional(),
  partnerId: z.string().trim().max(128).optional(),
  capabilityId: z.string().trim().max(128).optional(),
  partnerStatus: z.string().trim().max(32).optional(),
  capabilityType: z.string().trim().max(32).optional(),
  capabilityStatus: z.string().trim().max(32).optional(),
  visibility: z.string().trim().max(32).optional(),
  installEligibility: z.string().trim().max(32).optional(),
  invokeEligibility: z.string().trim().max(64).optional(),
  v8Federation: z.string().trim().max(16).optional(),
  v9FederatedDirectory: z.string().trim().max(16).optional(),
})

export function parseDirectoryScopeFromRequest(request: Request) {
  const url = new URL(request.url)
  return DirectoryScopeSchema.parse({
    organizationId: request.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user',
    role: request.headers.get('x-org-role') ?? url.searchParams.get('role') ?? 'member',
  })
}

export function parseDirectoryQueryFromRequest(request: Request) {
  const url = new URL(request.url)
  return DirectoryQuerySchema.parse({
    query: url.searchParams.get('q') ?? undefined,
    partnerId: url.searchParams.get('partnerId') ?? undefined,
    capabilityId: url.searchParams.get('capabilityId') ?? undefined,
    partnerStatus: url.searchParams.get('partnerStatus') ?? undefined,
    capabilityType: url.searchParams.get('capabilityType') ?? undefined,
    capabilityStatus: url.searchParams.get('capabilityStatus') ?? undefined,
    visibility: url.searchParams.get('visibility') ?? undefined,
    installEligibility: url.searchParams.get('installEligibility') ?? undefined,
    invokeEligibility: url.searchParams.get('invokeEligibility') ?? undefined,
    v8Federation: url.searchParams.get('v8Federation') ?? undefined,
    v9FederatedDirectory: url.searchParams.get('v9FederatedDirectory') ?? undefined,
  })
}

export function requireDirectoryEnabled(overrides?: DirectoryGateOverrides) {
  const gate = resolveDirectoryGateState(getV8FeatureFlags(), getV9FeatureFlags(), overrides)
  if (!gate.v8FederationEnabled || !gate.v9FederatedDirectoryEnabled) {
    return NextResponse.json({ error: 'Federated directory projection is disabled' }, { status: 404 })
  }
  return null
}

export type DirectoryRoleValue = z.infer<typeof DirectoryRole>
