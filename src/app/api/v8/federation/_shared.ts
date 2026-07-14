import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  isFederationBoundaryEnforcementEnabled,
  isFederationCredentialIssuanceEnabled,
  isFederationEnabled,
  isFederationEvidencePackageEnabled,
  isFederationPartnerOnboardingEnabled,
} from '@/server/v8/federation'

export const FederationRole = z.enum(['viewer', 'member', 'admin', 'owner'])

export const FederationScopeSchema = z.object({
  organizationId: z.string().min(1),
  role: FederationRole.default('member'),
})

export const FederationPartnerCreateSchema = z.object({
  organizationId: z.string().min(1).optional(),
  role: FederationRole.default('member').optional(),
  name: z.string().min(1).max(128),
  partnerType: z.string().min(1).max(64).optional(),
  contactRef: z.string().max(256).nullable().optional(),
  sourceTrustDomainId: z.string().min(1).nullable().optional(),
  meshRouteId: z.string().min(1).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
})

export const FederationPartnerPatchSchema = z.object({
  organizationId: z.string().min(1).optional(),
  role: FederationRole.default('member').optional(),
  id: z.string().min(1),
  name: z.string().min(1).max(128).optional(),
  partnerType: z.string().min(1).max(64).optional(),
  contactRef: z.string().max(256).nullable().optional(),
  sourceTrustDomainId: z.string().min(1).nullable().optional(),
  meshRouteId: z.string().min(1).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
})

export const FederationEvidenceCreateSchema = z.object({
  organizationId: z.string().min(1).optional(),
  role: FederationRole.default('member').optional(),
  evidenceType: z.enum(['IDENTITY', 'SECURITY_PROFILE', 'DATA_HANDLING', 'RUNTIME_CAPABILITY', 'CONTACT', 'INCIDENT_RESPONSE']),
  sourceRef: z.string().min(1).max(512),
  checksum: z.string().min(1).max(128),
  verificationStatus: z.enum(['pending', 'verified', 'warn', 'failed']).optional(),
  expiresAt: z.number().int().nonnegative().nullable().optional(),
  reviewedBy: z.string().max(128).nullable().optional(),
  reviewedAt: z.number().int().nonnegative().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
})

export const FederationBoundaryCreateSchema = z.object({
  organizationId: z.string().min(1).optional(),
  role: FederationRole.default('member').optional(),
  allowedOrganizations: z.array(z.string().min(1)).default([]),
  allowedProjects: z.array(z.string().min(1)).default([]),
  allowedCapabilities: z.array(z.string().min(1)).default([]),
  allowedTools: z.array(z.string().min(1)).default([]),
  dataClassification: z.string().min(1).max(64).default('internal'),
  rateLimitProfile: z.string().min(1).max(64).default('standard'),
  approvalProfile: z.string().min(1).max(128).default('human-confirmation'),
  expiresAt: z.number().int().nonnegative().nullable().optional(),
})

export const FederationCredentialCreateSchema = z.object({
  organizationId: z.string().min(1).optional(),
  role: FederationRole.default('member').optional(),
  credentialType: z.string().min(1).max(64).default('restricted'),
  scopeHash: z.string().min(1).max(128),
  expiresAt: z.number().int().nonnegative().nullable().optional(),
})

export const FederationBoundaryTestSchema = z.object({
  organizationId: z.string().min(1).optional(),
  role: FederationRole.default('member').optional(),
  scenario: z.enum(['baseline', 'post-suspend', 'post-expiry']).default('baseline'),
})

export function parseFederationScopeFromRequest(request: Request) {
  const url = new URL(request.url)
  return FederationScopeSchema.parse({
    organizationId: request.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user',
    role: request.headers.get('x-org-role') ?? url.searchParams.get('role') ?? 'member',
  })
}

export function requireFederationEnabled() {
  if (!isFederationEnabled()) {
    return NextResponse.json({ error: 'Federation capability is disabled' }, { status: 404 })
  }
  return null
}

export function requireFederationPartnerOnboardingEnabled() {
  if (!isFederationEnabled()) {
    return NextResponse.json({ error: 'Federation capability is disabled' }, { status: 404 })
  }
  if (!isFederationPartnerOnboardingEnabled()) {
    return NextResponse.json({ error: 'Federation partner onboarding is disabled' }, { status: 404 })
  }
  return null
}

export function requireFederationBoundaryEnforcementEnabled() {
  if (!isFederationEnabled()) {
    return NextResponse.json({ error: 'Federation capability is disabled' }, { status: 404 })
  }
  if (!isFederationBoundaryEnforcementEnabled()) {
    return NextResponse.json({ error: 'Federation boundary enforcement is disabled' }, { status: 404 })
  }
  return null
}

export function requireFederationCredentialIssuanceEnabled() {
  if (!isFederationEnabled()) {
    return NextResponse.json({ error: 'Federation capability is disabled' }, { status: 404 })
  }
  if (!isFederationCredentialIssuanceEnabled()) {
    return NextResponse.json({ error: 'Federation credential issuance is disabled' }, { status: 404 })
  }
  return null
}

export function requireFederationEvidencePackageEnabled() {
  if (!isFederationEnabled()) {
    return NextResponse.json({ error: 'Federation capability is disabled' }, { status: 404 })
  }
  if (!isFederationEvidencePackageEnabled()) {
    return NextResponse.json({ error: 'Federation evidence packages are disabled' }, { status: 404 })
  }
  return null
}

type FederationRoleValue = z.infer<typeof FederationRole>

export function requireFederationMutable(role: FederationRoleValue) {
  if (role === 'viewer') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  return null
}
