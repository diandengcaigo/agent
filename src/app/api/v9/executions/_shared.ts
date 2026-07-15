import { NextResponse } from 'next/server'
import { z } from 'zod'

import { getV8FeatureFlags } from '@/config/v8-features'
import { getV9FeatureFlags } from '@/config/v9-features'
import {
  resolveFederatedExecutionGateState,
  type FederatedExecutionGateOverrides,
} from '@/server/v9/federated-execution'

const FederatedExecutionRole = z.enum(['viewer', 'member', 'admin', 'owner'])

const FederatedExecutionScopeSchema = z.object({
  organizationId: z.string().min(1),
  role: FederatedExecutionRole.default('member'),
})

const FederatedExecutionQuerySchema = z.object({
  query: z.string().trim().max(256).optional(),
  executionId: z.string().trim().max(128).optional(),
  approvalId: z.string().trim().max(128).optional(),
  artifactId: z.string().trim().max(128).optional(),
  evidenceId: z.string().trim().max(128).optional(),
  status: z.string().trim().max(32).optional(),
  v8Federation: z.string().trim().max(16).optional(),
  v9FederatedExecution: z.string().trim().max(16).optional(),
})

export function parseFederatedExecutionScopeFromRequest(request: Request) {
  const url = new URL(request.url)
  return FederatedExecutionScopeSchema.parse({
    organizationId: request.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user',
    role: request.headers.get('x-org-role') ?? url.searchParams.get('role') ?? 'member',
  })
}

export function parseFederatedExecutionQueryFromRequest(request: Request) {
  const url = new URL(request.url)
  return FederatedExecutionQuerySchema.parse({
    query: url.searchParams.get('q') ?? undefined,
    executionId: url.searchParams.get('executionId') ?? undefined,
    approvalId: url.searchParams.get('approvalId') ?? undefined,
    artifactId: url.searchParams.get('artifactId') ?? undefined,
    evidenceId: url.searchParams.get('evidenceId') ?? undefined,
    status: url.searchParams.get('status') ?? undefined,
    v8Federation: url.searchParams.get('v8Federation') ?? undefined,
    v9FederatedExecution: url.searchParams.get('v9FederatedExecution') ?? undefined,
  })
}

export function requireFederatedExecutionEnabled(overrides?: FederatedExecutionGateOverrides) {
  const gate = resolveFederatedExecutionGateState(getV8FeatureFlags(), getV9FeatureFlags(), overrides)
  if (!gate.v8FederationEnabled || !gate.v9FederatedExecutionEnabled) {
    return NextResponse.json({ error: 'Federated execution projection is disabled' }, { status: 404 })
  }
  return null
}

export type FederatedExecutionRoleValue = z.infer<typeof FederatedExecutionRole>
