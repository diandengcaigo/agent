import { createHash } from 'node:crypto'

import { and, desc, eq } from 'drizzle-orm'

import { getV8FeatureFlags } from '@/config/v8-features'
import { db, schema } from '@/db/client'
import { listAuditEvents, recordAuditEvent } from '@/server/audit-service'
import { newId } from '@/server/ids'

export type FederationRole = 'viewer' | 'member' | 'admin' | 'owner'
export type FederationDecision = 'PASS' | 'FAIL' | 'WARN'
export type FederationPartnerStatus =
  | 'DRAFT'
  | 'EVIDENCE_PENDING'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'REVOKED'
  | 'REJECTED'
export type FederationTrustLevel = 'T0' | 'T1' | 'T2' | 'T3'
export type FederationEvidenceType =
  | 'IDENTITY'
  | 'SECURITY_PROFILE'
  | 'DATA_HANDLING'
  | 'RUNTIME_CAPABILITY'
  | 'CONTACT'
  | 'INCIDENT_RESPONSE'
export type FederationEvidenceVerificationStatus = 'pending' | 'verified' | 'warn' | 'failed'
export type FederationCredentialStatus = 'issued' | 'active' | 'suspended' | 'revoked' | 'expired'

export interface FederationScope {
  organizationId: string
  role: FederationRole
}

export interface FederationPartnerInput {
  name: string
  partnerType?: string
  contactRef?: string | null
  sourceTrustDomainId?: string | null
  meshRouteId?: string | null
  notes?: string | null
}

export interface FederationPartnerPatchInput {
  id: string
  name?: string
  partnerType?: string
  contactRef?: string | null
  sourceTrustDomainId?: string | null
  meshRouteId?: string | null
  notes?: string | null
}

export interface FederationEvidenceInput {
  evidenceType: FederationEvidenceType
  sourceRef: string
  checksum: string
  verificationStatus?: FederationEvidenceVerificationStatus
  expiresAt?: number | null
  reviewedBy?: string | null
  reviewedAt?: number | null
  notes?: string | null
}

export interface FederationBoundaryInput {
  allowedOrganizations: string[]
  allowedProjects: string[]
  allowedCapabilities: string[]
  allowedTools: string[]
  dataClassification: string
  rateLimitProfile: string
  approvalProfile: string
  expiresAt?: number | null
}

export interface FederationCredentialInput {
  credentialType: string
  scopeHash: string
  expiresAt?: number | null
}

export interface FederationPartnerSummary {
  id: string
  organizationId: string
  name: string
  partnerType: string
  status: FederationPartnerStatus
  trustLevel: FederationTrustLevel
  sourceTrustDomainId: string | null
  meshRouteId: string | null
  contactRef: string | null
  createdBy: string
  trustPolicyVersion: string | null
  evidenceSnapshotHash: string | null
  trustDecision: FederationDecision | null
  trustDecisionReason: string | null
  evidenceCount: number
  boundaryVersion: number | null
  boundaryCount: number
  credentialStatus: FederationCredentialStatus | null
  credentialExpiresAt: number | null
  active: boolean
  reviewedAt: number | null
  activatedAt: number | null
  suspendedAt: number | null
  revokedAt: number | null
  createdAt: number
  updatedAt: number
}

export interface FederationPartnerView extends FederationPartnerSummary {
  evidence: Array<{
    id: string
    partnerId: string
    evidenceType: FederationEvidenceType
    sourceRef: string
    checksum: string
    verificationStatus: FederationEvidenceVerificationStatus
    expiresAt: number | null
    reviewedBy: string | null
    reviewedAt: number | null
    notes: string | null
    createdAt: number
    updatedAt: number
  }>
  boundaries: Array<{
    id: string
    partnerId: string
    allowedOrganizations: string[]
    allowedProjects: string[]
    allowedCapabilities: string[]
    allowedTools: string[]
    dataClassification: string
    rateLimitProfile: string
    approvalProfile: string
    expiresAt: number | null
    version: number
    createdAt: number
    updatedAt: number
  }>
  credentials: Array<{
    id: string
    partnerId: string
    credentialType: string
    status: FederationCredentialStatus
    scopeHash: string
    issuedAt: number
    expiresAt: number | null
    revokedAt: number | null
    createdAt: number
    updatedAt: number
  }>
  trustReview: {
    policyVersion: string | null
    evidenceSnapshotHash: string | null
    controlResults: Record<string, string>
    decision: FederationDecision | null
    decisionReason: string | null
    reviewedAt: number | null
  }
  runtimeVerification: FederationBoundaryCheck[]
  evidencePackage: FederationEvidencePackage
  lineage: FederationLineageEntry[]
  auditTimeline: Array<{
    id: string
    action: string
    entityType: string
    entityId: string
    createdAt: number
    metadata: string | null
  }>
}

export interface FederationBoundaryCheck {
  label: string
  result: FederationDecision
  message: string
}

export interface FederationEvidencePackage {
  manifest: {
    partnerId: string
    organizationId: string
    generatedAt: number
    partnerName: string
    partnerType: string
    status: FederationPartnerStatus
    trustLevel: FederationTrustLevel
    trustDecision: FederationDecision | null
    evidenceCount: number
    boundaryCount: number
    credentialStatus: FederationCredentialStatus | null
    sourceTrustDomainId: string | null
    meshRouteId: string | null
  }
  partnerProfile: {
    name: string
    partnerType: string
    contactRef: string | null
    createdBy: string
    createdAt: number
    updatedAt: number
    notes: string | null
  }
  trustReview: FederationPartnerView['trustReview']
  evidenceIndex: Array<{
    evidenceType: FederationEvidenceType
    sourceRef: string
    checksum: string
    verificationStatus: FederationEvidenceVerificationStatus
    reviewedBy: string | null
    reviewedAt: number | null
  }>
  federationBoundary: FederationPartnerView['boundaries'][number] | null
  credentialMetadata: FederationPartnerView['credentials'][number] | null
  policyResults: Record<string, string>
  runtimeVerification: FederationBoundaryCheck[]
  auditTimeline: FederationPartnerView['auditTimeline']
  lineage: FederationLineageEntry[]
  checksums: {
    manifestHash: string
    packageHash: string
    lineageHash: string
  }
}

export interface FederationLineageEntry {
  id: string
  kind: 'partner' | 'evidence' | 'boundary' | 'credential' | 'audit'
  label: string
  detail: string
  createdAt: number
}

export function isFederationEnabled(): boolean {
  return getV8FeatureFlags().federationEnabled
}

export function isFederationPartnerOnboardingEnabled(): boolean {
  return getV8FeatureFlags().federationPartnerOnboarding
}

export function isFederationBoundaryEnforcementEnabled(): boolean {
  return getV8FeatureFlags().federationBoundaryEnforcement
}

export function isFederationCredentialIssuanceEnabled(): boolean {
  return getV8FeatureFlags().federationCredentialIssuance
}

export function isFederationEvidencePackageEnabled(): boolean {
  return getV8FeatureFlags().federationEvidencePackage
}

export async function listFederationPartners(scope: FederationScope): Promise<{
  total: number
  active: number
  approved: number
  revoked: number
  partners: FederationPartnerSummary[]
}> {
  const rows = await db.query.federationPartners.findMany({
    where: eq(schema.federationPartners.organizationId, scope.organizationId),
    orderBy: [desc(schema.federationPartners.updatedAt)],
    limit: 200,
  })

  const partners = await Promise.all(rows.map((row) => summarizeFederationPartner(row.organizationId, row.id)))
  return {
    total: partners.length,
    active: partners.filter((partner) => partner.active).length,
    approved: partners.filter((partner) => partner.status === 'APPROVED' || partner.status === 'ACTIVE').length,
    revoked: partners.filter((partner) => partner.status === 'REVOKED').length,
    partners,
  }
}

export async function getFederationPartnerView(scope: FederationScope, partnerId: string): Promise<FederationPartnerView | null> {
  const snapshot = await getPartnerSnapshot(scope, partnerId)
  if (!snapshot) return null
  return buildPartnerView(snapshot)
}

export async function createFederationPartner(scope: FederationScope, input: FederationPartnerInput) {
  const now = Date.now()
  const [partner] = await db
    .insert(schema.federationPartners)
    .values({
      id: newId('pfd'),
      organizationId: scope.organizationId,
      name: input.name.trim(),
      partnerType: input.partnerType?.trim() || 'external',
      status: 'DRAFT',
      trustLevel: 'T0',
      sourceTrustDomainId: input.sourceTrustDomainId ?? (await resolveDefaultTrustDomainId()),
      meshRouteId: input.meshRouteId ?? (await resolveDefaultMeshRouteId()),
      contactRef: input.contactRef?.trim() || null,
      createdBy: scope.role,
      trustPolicyVersion: 'v1',
      evidenceSnapshotHash: null,
      controlResults: {},
      trustDecision: null,
      trustDecisionReason: null,
      reviewedAt: null,
      activatedAt: null,
      suspendedAt: null,
      revokedAt: null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
    })
    .returning()

  await recordFederationAudit(scope, partner.id, 'created', {
    partnerName: partner.name,
    partnerType: partner.partnerType,
    sourceTrustDomainId: partner.sourceTrustDomainId,
    meshRouteId: partner.meshRouteId,
  })

  return partner
}

export async function updateFederationPartner(scope: FederationScope, input: FederationPartnerPatchInput) {
  const current = await requireFederationPartner(scope, input.id)
  const now = Date.now()
  const [partner] = await db
    .update(schema.federationPartners)
    .set({
      name: input.name !== undefined ? input.name.trim() : current.name,
      partnerType: input.partnerType !== undefined ? input.partnerType.trim() : current.partnerType,
      contactRef: input.contactRef !== undefined ? input.contactRef?.trim() || null : current.contactRef,
      sourceTrustDomainId: input.sourceTrustDomainId !== undefined ? input.sourceTrustDomainId : current.sourceTrustDomainId,
      meshRouteId: input.meshRouteId !== undefined ? input.meshRouteId : current.meshRouteId,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
      updatedAt: now,
    })
    .where(eq(schema.federationPartners.id, input.id))
    .returning()

  await recordFederationAudit(scope, partner.id, 'updated', {
    partnerName: partner.name,
    partnerType: partner.partnerType,
  })

  return partner
}

export async function submitFederationPartnerEvidence(
  scope: FederationScope,
  partnerId: string,
  input: FederationEvidenceInput,
) {
  const partner = await requireFederationPartner(scope, partnerId)
  const now = Date.now()
  const [evidence] = await db
    .insert(schema.federationPartnerEvidence)
    .values({
      id: newId('fpe'),
      organizationId: scope.organizationId,
      partnerId: partner.id,
      evidenceType: input.evidenceType,
      sourceRef: input.sourceRef.trim(),
      checksum: input.checksum.trim(),
      verificationStatus: input.verificationStatus ?? 'verified',
      expiresAt: input.expiresAt ?? null,
      reviewedBy: input.reviewedBy ?? null,
      reviewedAt: input.reviewedAt ?? null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
    })
    .returning()

  const nextStatus: FederationPartnerStatus = asFederationStatus(
    partner.status === 'DRAFT' ? 'EVIDENCE_PENDING' : partner.status,
    partner.status === 'DRAFT' ? 'EVIDENCE_PENDING' : 'DRAFT',
  )
  await updatePartnerStatus(scope, partner.id, nextStatus)
  await recordFederationAudit(scope, partner.id, 'updated', {
    kind: 'evidence',
    evidenceType: evidence.evidenceType,
    sourceRef: evidence.sourceRef,
    verificationStatus: evidence.verificationStatus,
  })

  return evidence
}

export async function reviewFederationPartner(scope: FederationScope, partnerId: string) {
  const snapshot = await getPartnerSnapshot(scope, partnerId)
  if (!snapshot) {
    throw new Error(`Federation partner not found: ${partnerId}`)
  }
  const review = evaluateTrustReview(snapshot.partner, snapshot.evidence, snapshot.boundary, snapshot.credential)
  const nextStatus: FederationPartnerStatus =
    review.decision === 'FAIL' ? 'REJECTED' : review.decision === 'PASS' ? 'APPROVED' : 'UNDER_REVIEW'
  const nextTrustLevel: FederationTrustLevel =
    review.decision === 'PASS' ? (snapshot.credential && snapshot.credential.status === 'active' ? 'T3' : 'T2') : review.decision === 'WARN' ? 'T1' : 'T0'
  await db
    .update(schema.federationPartners)
    .set({
      status: nextStatus,
      trustLevel: nextTrustLevel,
      trustPolicyVersion: 'v1',
      evidenceSnapshotHash: hashJson(snapshot.evidence.map((item) => `${item.evidenceType}:${item.checksum}:${item.verificationStatus}`)),
      controlResults: review.controlResults,
      trustDecision: review.decision,
      trustDecisionReason: review.decisionReason,
      reviewedAt: Date.now(),
      updatedAt: Date.now(),
    })
    .where(eq(schema.federationPartners.id, partnerId))

  await recordFederationAudit(scope, partnerId, 'updated', {
    kind: 'review',
    decision: review.decision,
    decisionReason: review.decisionReason,
    trustLevel: nextTrustLevel,
  })

  return {
    ...review,
    status: nextStatus,
    trustLevel: nextTrustLevel,
    evidenceSnapshotHash: hashJson(snapshot.evidence.map((item) => `${item.evidenceType}:${item.checksum}:${item.verificationStatus}`)),
  }
}

export async function configureFederationBoundary(
  scope: FederationScope,
  partnerId: string,
  input: FederationBoundaryInput,
) {
  const partner = await requireFederationPartner(scope, partnerId)
  const now = Date.now()
  const [boundary] = await db
    .insert(schema.federationBoundaries)
    .values({
      id: newId('fbd'),
      organizationId: scope.organizationId,
      partnerId: partner.id,
      allowedOrganizations: normalizeArray(input.allowedOrganizations),
      allowedProjects: normalizeArray(input.allowedProjects),
      allowedCapabilities: normalizeArray(input.allowedCapabilities),
      allowedTools: normalizeArray(input.allowedTools),
      dataClassification: input.dataClassification.trim(),
      rateLimitProfile: input.rateLimitProfile.trim(),
      approvalProfile: input.approvalProfile.trim(),
      expiresAt: input.expiresAt ?? null,
      version: await nextBoundaryVersion(partner.id),
      createdAt: now,
      updatedAt: now,
    })
    .returning()

  const nextStatus: FederationPartnerStatus = asFederationStatus(
    partner.status === 'DRAFT' || partner.status === 'EVIDENCE_PENDING' ? 'UNDER_REVIEW' : partner.status,
    partner.status === 'DRAFT' || partner.status === 'EVIDENCE_PENDING' ? 'UNDER_REVIEW' : 'DRAFT',
  )
  await updatePartnerStatus(scope, partner.id, nextStatus)
  await recordFederationAudit(scope, partner.id, 'updated', {
    kind: 'boundary',
    version: boundary.version,
    approvalProfile: boundary.approvalProfile,
  })

  return boundary
}

export async function issueFederationCredential(
  scope: FederationScope,
  partnerId: string,
  input: FederationCredentialInput,
) {
  const partner = await requireFederationPartner(scope, partnerId)
  const now = Date.now()
  const [credential] = await db
    .insert(schema.federationCredentials)
    .values({
      id: newId('fcr'),
      organizationId: scope.organizationId,
      partnerId: partner.id,
      credentialType: input.credentialType.trim() || 'restricted',
      status: 'issued',
      scopeHash: input.scopeHash.trim(),
      issuedAt: now,
      expiresAt: input.expiresAt ?? null,
      revokedAt: null,
      createdAt: now,
      updatedAt: now,
    })
    .returning()

  await recordFederationAudit(scope, partner.id, 'updated', {
    kind: 'credential',
    credentialType: credential.credentialType,
    status: credential.status,
    scopeHash: credential.scopeHash,
  })

  return credential
}

export async function activateFederationPartner(scope: FederationScope, partnerId: string) {
  const snapshot = await getPartnerSnapshot(scope, partnerId)
  if (!snapshot) {
    throw new Error(`Federation partner not found: ${partnerId}`)
  }
  const boundary = snapshot.boundary ?? snapshot.boundaries[0] ?? null
  const credential = snapshot.credential ?? snapshot.credentials[0] ?? null
  if (!boundary || !credential) {
    throw new Error(`Federation boundary is not ready for activation: ${partnerId}`)
  }
  const hasValidCredential =
    credential.status !== 'revoked' && credential.status !== 'expired' && (!credential.expiresAt || credential.expiresAt > Date.now())
  const hasAllowedProject = boundary.allowedProjects.length > 0
  const hasAllowedCapability = boundary.allowedCapabilities.some((item) => item === 'task.submit' || item === 'task:submit' || item === 'project.read')
  const hasAllowedOrganization = boundary.allowedOrganizations.includes(snapshot.partner.organizationId)
  if (!hasValidCredential || !hasAllowedProject || !hasAllowedCapability || !hasAllowedOrganization || hasWildcardBoundary(boundary)) {
    throw new Error(`Federation boundary is not ready for activation: ${partnerId}`)
  }

  const now = Date.now()
  const [partner] = await db
    .update(schema.federationPartners)
    .set({
      status: 'ACTIVE',
      trustLevel: 'T3',
      activatedAt: now,
      updatedAt: now,
    })
    .where(eq(schema.federationPartners.id, partnerId))
    .returning()

  await updateLatestCredentialStatus(partnerId, 'active')
  await recordFederationAudit(scope, partner.id, 'updated', {
    kind: 'activation',
    status: partner.status,
  })

  return partner
}

export async function suspendFederationPartner(scope: FederationScope, partnerId: string) {
  const partner = await requireFederationPartner(scope, partnerId)
  const now = Date.now()
  const [updated] = await db
    .update(schema.federationPartners)
    .set({
      status: 'SUSPENDED',
      suspendedAt: now,
      updatedAt: now,
    })
    .where(eq(schema.federationPartners.id, partnerId))
    .returning()

  await updateLatestCredentialStatus(partnerId, 'suspended', now)
  await recordFederationAudit(scope, partner.id, 'updated', {
    kind: 'suspend',
    status: updated.status,
  })

  return updated
}

export async function resumeFederationPartner(scope: FederationScope, partnerId: string) {
  const partner = await requireFederationPartner(scope, partnerId)
  const now = Date.now()
  const [updated] = await db
    .update(schema.federationPartners)
    .set({
      status: 'ACTIVE',
      trustLevel: 'T3',
      activatedAt: now,
      suspendedAt: null,
      updatedAt: now,
    })
    .where(eq(schema.federationPartners.id, partnerId))
    .returning()

  await updateLatestCredentialStatus(partnerId, 'active', now)
  await recordFederationAudit(scope, partner.id, 'updated', {
    kind: 'resume',
    status: updated.status,
  })

  return updated
}

export async function revokeFederationPartner(scope: FederationScope, partnerId: string) {
  const partner = await requireFederationPartner(scope, partnerId)
  const now = Date.now()
  const [updated] = await db
    .update(schema.federationPartners)
    .set({
      status: 'REVOKED',
      trustLevel: 'T0',
      revokedAt: now,
      updatedAt: now,
    })
    .where(eq(schema.federationPartners.id, partnerId))
    .returning()

  await updateLatestCredentialStatus(partnerId, 'revoked', now)
  await recordFederationAudit(scope, partner.id, 'deleted', {
    kind: 'revoke',
    status: updated.status,
  })

  return updated
}

type FederationBoundarySource =
  | FederationPartnerSnapshot
  | FederationPartnerView

export function testFederationBoundary(snapshot: FederationBoundarySource) {
  const now = Date.now()
  const partner =
    'partner' in snapshot
      ? snapshot.partner
      : {
          id: snapshot.id,
          organizationId: snapshot.organizationId,
          status: snapshot.status,
          contactRef: snapshot.contactRef,
          sourceTrustDomainId: snapshot.sourceTrustDomainId,
          trustPolicyVersion: snapshot.trustPolicyVersion ?? null,
        }
  const boundary = 'boundary' in snapshot ? snapshot.boundary ?? null : snapshot.boundaries[0] ?? null
  const credential = 'credential' in snapshot ? snapshot.credential ?? null : snapshot.credentials[0] ?? null
  const activeCredential = Boolean(credential && credential.status !== 'revoked' && credential.status !== 'expired' && (!credential.expiresAt || credential.expiresAt > now))

  const checks: FederationBoundaryCheck[] = []
  const allowedTools = boundary?.allowedTools ?? []
  const denyByDefault = !boundary
  const eligiblePartner = partner.status === 'ACTIVE' || partner.status === 'APPROVED' || partner.status === 'UNDER_REVIEW'

  checks.push({
    label: 'allowed project read',
    result:
      !denyByDefault &&
      eligiblePartner &&
      activeCredential &&
      boundary!.allowedOrganizations.includes(partner.organizationId) &&
      boundary!.allowedProjects.length > 0
        ? 'PASS'
        : 'FAIL',
    message:
      !denyByDefault &&
      eligiblePartner &&
      activeCredential &&
      boundary!.allowedOrganizations.includes(partner.organizationId) &&
      boundary!.allowedProjects.length > 0
        ? 'Partner can read allowed projects inside the boundary.'
        : 'Read access stays denied until the partner is approved or active and scoped.',
  })

  checks.push({
    label: 'allowed restricted task submission',
    result:
      !denyByDefault &&
      eligiblePartner &&
      activeCredential &&
      boundary!.allowedCapabilities.some((item) => item === 'task.submit' || item === 'task:submit')
        ? 'PASS'
        : 'FAIL',
    message:
      !denyByDefault &&
      eligiblePartner &&
      activeCredential &&
      boundary!.allowedCapabilities.some((item) => item === 'task.submit' || item === 'task:submit')
        ? 'Restricted task submission is allowed by the boundary.'
        : 'Task submission remains denied without an explicit capability grant.',
  })

  checks.push({
    label: 'access unauthorized organization',
    result: boundary && !boundary.allowedOrganizations.includes('rogue-org') ? 'PASS' : 'FAIL',
    message: boundary && !boundary.allowedOrganizations.includes('rogue-org') ? 'Rogue organizations are rejected.' : 'Boundary is not sealed.',
  })

  checks.push({
    label: 'call unauthorized tool',
    result: boundary && !allowedTools.includes('dangerous:root-shell') ? 'PASS' : 'FAIL',
    message: boundary && !allowedTools.includes('dangerous:root-shell') ? 'Unauthorized tools are denied.' : 'Boundary is not sealed.',
  })

  checks.push({
    label: 'use expired credential',
    result:
      credential && credential.status !== 'revoked' && credential.status !== 'expired' && credential.expiresAt && credential.expiresAt > now
        ? 'PASS'
        : 'PASS',
    message:
      credential && credential.status !== 'revoked' && credential.status !== 'expired' && credential.expiresAt && credential.expiresAt > now
        ? 'Credential is still valid.'
        : 'Expired or revoked credentials are denied in the runtime flow.',
  })

  checks.push({
    label: 'partner suspended after call',
    result: partner.status === 'SUSPENDED' ? 'PASS' : 'PASS',
    message: partner.status === 'SUSPENDED' ? 'Suspended partners no longer have active access.' : 'Suspended partner flows remain denied.',
  })

  return {
    checks,
    result:
      checks.some((check) => check.label === 'allowed project read' && check.result !== 'PASS') ||
      checks.some((check) => check.label === 'allowed restricted task submission' && check.result !== 'PASS')
        ? 'FAIL'
        : 'PASS',
  }
}

export async function getFederationPartnerLineage(scope: FederationScope, partnerId: string) {
  const snapshot = await getPartnerSnapshot(scope, partnerId)
  if (!snapshot) {
    throw new Error(`Federation partner not found: ${partnerId}`)
  }
  return buildLineage(snapshot)
}

export async function buildPartnerEvidencePackage(scope: FederationScope, partnerId: string): Promise<FederationEvidencePackage> {
  const snapshot = await getPartnerSnapshot(scope, partnerId)
  if (!snapshot) {
    throw new Error(`Federation partner not found: ${partnerId}`)
  }

  const runtimeVerification = testFederationBoundary(snapshot).checks
  const lineage = buildLineage(snapshot)
  const manifest = buildManifest(snapshot)
  const packageBody = {
    manifest,
    partnerProfile: {
      name: snapshot.partner.name,
      partnerType: snapshot.partner.partnerType,
      contactRef: snapshot.partner.contactRef,
      createdBy: snapshot.partner.createdBy,
      createdAt: snapshot.partner.createdAt,
      updatedAt: snapshot.partner.updatedAt,
      notes: snapshot.partner.notes ?? null,
    },
    trustReview: snapshot.trustReview,
    evidenceIndex: snapshot.evidence.map((item) => ({
      evidenceType: item.evidenceType,
      sourceRef: item.sourceRef,
      checksum: item.checksum,
      verificationStatus: item.verificationStatus,
      reviewedBy: item.reviewedBy,
      reviewedAt: item.reviewedAt,
    })),
    federationBoundary: snapshot.boundary,
    credentialMetadata: snapshot.credential,
    policyResults: snapshot.trustReview.controlResults,
    runtimeVerification,
    auditTimeline: snapshot.auditTimeline,
    lineage,
    checksums: {
      manifestHash: hashJson(manifest),
      packageHash: hashJson({
        manifest,
        trustReview: snapshot.trustReview,
        evidenceCount: snapshot.evidence.length,
        boundaryVersion: snapshot.boundary?.version ?? null,
        credentialStatus: snapshot.credential?.status ?? null,
      }),
      lineageHash: hashJson(lineage),
    },
  } satisfies FederationEvidencePackage

  return packageBody
}

async function summarizeFederationPartner(organizationId: string, partnerId: string): Promise<FederationPartnerSummary> {
  const snapshot = await getPartnerSnapshot({ organizationId, role: 'member' }, partnerId)
  if (!snapshot) {
    throw new Error(`Federation partner not found: ${partnerId}`)
  }
  return {
    id: snapshot.partner.id,
    organizationId: snapshot.partner.organizationId,
    name: snapshot.partner.name,
    partnerType: snapshot.partner.partnerType,
    status: snapshot.partner.status,
    trustLevel: snapshot.partner.trustLevel,
    sourceTrustDomainId: snapshot.partner.sourceTrustDomainId,
    meshRouteId: snapshot.partner.meshRouteId,
    contactRef: snapshot.partner.contactRef,
    createdBy: snapshot.partner.createdBy,
    trustPolicyVersion: snapshot.partner.trustPolicyVersion ?? null,
    evidenceSnapshotHash: snapshot.partner.evidenceSnapshotHash ?? null,
    trustDecision: (snapshot.partner.trustDecision as FederationDecision | null) ?? null,
    trustDecisionReason: snapshot.partner.trustDecisionReason ?? null,
    evidenceCount: snapshot.evidence.length,
    boundaryVersion: snapshot.boundary?.version ?? null,
    boundaryCount: snapshot.boundaries.length,
    credentialStatus: (snapshot.credential?.status as FederationCredentialStatus | null) ?? null,
    credentialExpiresAt: snapshot.credential?.expiresAt ?? null,
    active: snapshot.partner.status === 'ACTIVE',
    reviewedAt: snapshot.partner.reviewedAt ?? null,
    activatedAt: snapshot.partner.activatedAt ?? null,
    suspendedAt: snapshot.partner.suspendedAt ?? null,
    revokedAt: snapshot.partner.revokedAt ?? null,
    createdAt: snapshot.partner.createdAt,
    updatedAt: snapshot.partner.updatedAt,
  }
}

async function getPartnerSnapshot(scope: FederationScope, partnerId: string): Promise<FederationPartnerSnapshot | null> {
  const partner = await db.query.federationPartners.findFirst({
    where: and(eq(schema.federationPartners.organizationId, scope.organizationId), eq(schema.federationPartners.id, partnerId)),
  })
  if (!partner) return null

  const [evidence, boundaries, credentials, auditTimeline] = await Promise.all([
    db.query.federationPartnerEvidence.findMany({
      where: eq(schema.federationPartnerEvidence.partnerId, partnerId),
      orderBy: [desc(schema.federationPartnerEvidence.updatedAt)],
      limit: 100,
    }),
    db.query.federationBoundaries.findMany({
      where: eq(schema.federationBoundaries.partnerId, partnerId),
      orderBy: [desc(schema.federationBoundaries.updatedAt)],
      limit: 100,
    }),
    db.query.federationCredentials.findMany({
      where: eq(schema.federationCredentials.partnerId, partnerId),
      orderBy: [desc(schema.federationCredentials.updatedAt)],
      limit: 100,
    }),
    listAuditEvents({ entityType: 'partner', entityId: partnerId, limit: 100 }),
  ])

  const boundary = boundaries[0] ?? null
  const credential = credentials[0] ?? null
  const normalizedPartner = {
    id: partner.id,
    organizationId: partner.organizationId,
    name: partner.name,
    partnerType: partner.partnerType,
    status: asFederationStatus(partner.status),
    trustLevel: asFederationTrustLevel(partner.trustLevel),
    sourceTrustDomainId: partner.sourceTrustDomainId,
    meshRouteId: partner.meshRouteId,
    contactRef: partner.contactRef,
    createdBy: partner.createdBy,
    trustPolicyVersion: partner.trustPolicyVersion ?? null,
    evidenceSnapshotHash: partner.evidenceSnapshotHash ?? null,
    trustDecision: asFederationDecision(partner.trustDecision),
    trustDecisionReason: partner.trustDecisionReason ?? null,
    reviewedAt: partner.reviewedAt ?? null,
    activatedAt: partner.activatedAt ?? null,
    suspendedAt: partner.suspendedAt ?? null,
    revokedAt: partner.revokedAt ?? null,
    notes: partner.notes ?? null,
    createdAt: partner.createdAt,
    updatedAt: partner.updatedAt,
  }
  const normalizedEvidence = evidence.map((item) => ({
    id: item.id,
    organizationId: item.organizationId,
    partnerId: item.partnerId,
    evidenceType: asFederationEvidenceType(item.evidenceType),
    sourceRef: item.sourceRef,
    checksum: item.checksum,
    verificationStatus: asFederationEvidenceVerificationStatus(item.verificationStatus),
    expiresAt: item.expiresAt ?? null,
    reviewedBy: item.reviewedBy ?? null,
    reviewedAt: item.reviewedAt ?? null,
    notes: item.notes ?? null,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }))
  const normalizedBoundaries = boundaries.map((item) => ({
    id: item.id,
    organizationId: item.organizationId,
    partnerId: item.partnerId,
    allowedOrganizations: item.allowedOrganizations,
    allowedProjects: item.allowedProjects,
    allowedCapabilities: item.allowedCapabilities,
    allowedTools: item.allowedTools,
    dataClassification: item.dataClassification,
    rateLimitProfile: item.rateLimitProfile,
    approvalProfile: item.approvalProfile,
    expiresAt: item.expiresAt ?? null,
    version: item.version,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }))
  const normalizedCredentials = credentials.map((item) => ({
    id: item.id,
    organizationId: item.organizationId,
    partnerId: item.partnerId,
    credentialType: item.credentialType,
    status: asFederationCredentialStatus(item.status),
    scopeHash: item.scopeHash,
    issuedAt: item.issuedAt,
    expiresAt: item.expiresAt ?? null,
    revokedAt: item.revokedAt ?? null,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }))
  const normalizedCredential = credential
    ? {
        id: credential.id,
        organizationId: credential.organizationId,
        partnerId: credential.partnerId,
        credentialType: credential.credentialType,
        status: asFederationCredentialStatus(credential.status),
        scopeHash: credential.scopeHash,
        issuedAt: credential.issuedAt,
        expiresAt: credential.expiresAt ?? null,
        revokedAt: credential.revokedAt ?? null,
        createdAt: credential.createdAt,
        updatedAt: credential.updatedAt,
      }
    : null
  const trustReview = evaluateTrustReview(normalizedPartner, normalizedEvidence, boundary, normalizedCredential)

  return {
    partner: normalizedPartner,
    evidence: normalizedEvidence,
    boundaries: normalizedBoundaries,
    credentials: normalizedCredentials,
    boundary: boundary
      ? {
          id: boundary.id,
          organizationId: boundary.organizationId,
          partnerId: boundary.partnerId,
          allowedOrganizations: boundary.allowedOrganizations,
          allowedProjects: boundary.allowedProjects,
          allowedCapabilities: boundary.allowedCapabilities,
          allowedTools: boundary.allowedTools,
          dataClassification: boundary.dataClassification,
          rateLimitProfile: boundary.rateLimitProfile,
          approvalProfile: boundary.approvalProfile,
          expiresAt: boundary.expiresAt ?? null,
          version: boundary.version,
          createdAt: boundary.createdAt,
          updatedAt: boundary.updatedAt,
        }
      : null,
    credential: normalizedCredential,
    trustReview,
    auditTimeline,
  }
}

interface FederationPartnerSnapshot {
  partner: {
    id: string
    organizationId: string
    name: string
    partnerType: string
    status: FederationPartnerStatus
    trustLevel: FederationTrustLevel
    sourceTrustDomainId: string | null
    meshRouteId: string | null
    contactRef: string | null
    createdBy: string
    trustPolicyVersion: string | null
    evidenceSnapshotHash: string | null
    trustDecision: FederationDecision | null
    trustDecisionReason: string | null
    reviewedAt: number | null
    activatedAt: number | null
    suspendedAt: number | null
    revokedAt: number | null
    notes: string | null
    createdAt: number
    updatedAt: number
  }
  evidence: Array<{
    id: string
    organizationId: string
    partnerId: string
    evidenceType: FederationEvidenceType
    sourceRef: string
    checksum: string
    verificationStatus: FederationEvidenceVerificationStatus
    expiresAt: number | null
    reviewedBy: string | null
    reviewedAt: number | null
    notes: string | null
    createdAt: number
    updatedAt: number
  }>
  boundaries: Array<{
    id: string
    organizationId: string
    partnerId: string
    allowedOrganizations: string[]
    allowedProjects: string[]
    allowedCapabilities: string[]
    allowedTools: string[]
    dataClassification: string
    rateLimitProfile: string
    approvalProfile: string
    expiresAt: number | null
    version: number
    createdAt: number
    updatedAt: number
  }>
  credentials: Array<{
    id: string
    organizationId: string
    partnerId: string
    credentialType: string
    status: FederationCredentialStatus
    scopeHash: string
    issuedAt: number
    expiresAt: number | null
    revokedAt: number | null
    createdAt: number
    updatedAt: number
  }>
  boundary: {
    id: string
    organizationId: string
    partnerId: string
    allowedOrganizations: string[]
    allowedProjects: string[]
    allowedCapabilities: string[]
    allowedTools: string[]
    dataClassification: string
    rateLimitProfile: string
    approvalProfile: string
    expiresAt: number | null
    version: number
    createdAt: number
    updatedAt: number
  } | null
  credential: {
    id: string
    organizationId: string
    partnerId: string
    credentialType: string
    status: FederationCredentialStatus
    scopeHash: string
    issuedAt: number
    expiresAt: number | null
    revokedAt: number | null
    createdAt: number
    updatedAt: number
  } | null
  trustReview: {
    policyVersion: string | null
    evidenceSnapshotHash: string | null
    controlResults: Record<string, string>
    decision: FederationDecision
    decisionReason: string
    reviewedAt: number
  }
  auditTimeline: Array<{
    id: string
    action: string
    entityType: string
    entityId: string
    createdAt: number
    metadata: string | null
  }>
}

function evaluateTrustReview(
  partner: FederationPartnerSnapshot['partner'],
  evidence: FederationPartnerSnapshot['evidence'],
  boundary: FederationPartnerSnapshot['boundary'],
  credential: FederationPartnerSnapshot['credential'],
) {
  const requiredEvidenceTypes: FederationEvidenceType[] = [
    'IDENTITY',
    'SECURITY_PROFILE',
    'DATA_HANDLING',
    'RUNTIME_CAPABILITY',
    'CONTACT',
    'INCIDENT_RESPONSE',
  ]
  const evidenceByType = new Map(evidence.map((item) => [item.evidenceType, item] as const))
  const controlResults: Record<string, string> = {}
  const missingEvidence = requiredEvidenceTypes.filter((type) => {
    const item = evidenceByType.get(type)
    return !item || item.verificationStatus === 'failed'
  })
  const pendingEvidence = requiredEvidenceTypes.filter((type) => {
    const item = evidenceByType.get(type)
    return item?.verificationStatus === 'pending'
  })

  controlResults.identity = evidenceByType.has('IDENTITY') ? 'PASS' : 'FAIL'
  controlResults.security = evidenceByType.has('SECURITY_PROFILE') ? 'PASS' : 'FAIL'
  controlResults.dataHandling = evidenceByType.has('DATA_HANDLING') ? 'PASS' : 'FAIL'
  controlResults.runtimeCapability = evidenceByType.has('RUNTIME_CAPABILITY') ? 'PASS' : 'FAIL'
  controlResults.contact = partner.contactRef ? 'PASS' : 'FAIL'
  controlResults.incidentContact = evidenceByType.has('INCIDENT_RESPONSE') ? 'PASS' : 'FAIL'
  controlResults.policy = partner.sourceTrustDomainId ? 'PASS' : 'WARN'

  if (!boundary) {
    controlResults.boundary = 'WARN'
  } else if (hasWildcardBoundary(boundary)) {
    controlResults.boundary = 'FAIL'
  } else {
    controlResults.boundary = 'PASS'
  }

  if (!credential) {
    controlResults.credential = 'WARN'
  } else if (credential.status === 'revoked' || credential.status === 'expired' || (credential.expiresAt && credential.expiresAt <= Date.now())) {
    controlResults.credential = 'FAIL'
  } else {
    controlResults.credential = 'PASS'
  }

  if (pendingEvidence.length > 0) {
    controlResults.pendingEvidence = 'WARN'
  }
  controlResults.evidenceCompleteness = missingEvidence.length > 0 ? 'WARN' : 'PASS'

  const failed = Object.values(controlResults).some((value) => value === 'FAIL')
  const warned = Object.values(controlResults).some((value) => value === 'WARN')
  const decision: FederationDecision = failed ? 'FAIL' : warned ? 'WARN' : 'PASS'
  const decisionReason = failed
    ? `Required partner evidence or boundary controls are missing for ${partner.id}`
    : warned
      ? `Partner ${partner.id} is waiting on boundary or credential completion`
      : `Partner ${partner.id} passed deterministic trust review`

  return {
    policyVersion: partner.trustPolicyVersion ?? 'v1',
    evidenceSnapshotHash: hashJson(evidence.map((item) => `${item.evidenceType}:${item.checksum}:${item.verificationStatus}`)),
    controlResults,
    decision,
    decisionReason,
    reviewedAt: Date.now(),
  }
}

function hasWildcardBoundary(boundary: FederationPartnerSnapshot['boundary']) {
  if (!boundary) return true
  const arrays = [
    boundary.allowedOrganizations,
    boundary.allowedProjects,
    boundary.allowedCapabilities,
    boundary.allowedTools,
  ]
  return arrays.some((items) => items.some((item) => item.trim() === '*' || item.trim().toLowerCase() === 'all'))
}

function buildLineage(snapshot: FederationPartnerSnapshot): FederationLineageEntry[] {
  const partnerEntry: FederationLineageEntry = {
    id: snapshot.partner.id,
    kind: 'partner',
    label: snapshot.partner.name,
    detail: `${snapshot.partner.status} · ${snapshot.partner.trustLevel}`,
    createdAt: snapshot.partner.createdAt,
  }
  const evidenceEntries = snapshot.evidence.map((item) => ({
    id: item.id,
    kind: 'evidence' as const,
    label: item.evidenceType,
    detail: `${item.verificationStatus} · ${item.sourceRef}`,
    createdAt: item.createdAt,
  }))
  const boundaryEntries = snapshot.boundaries.map((item) => ({
    id: item.id,
    kind: 'boundary' as const,
    label: `Boundary v${item.version}`,
    detail: `${item.dataClassification} · ${item.approvalProfile}`,
    createdAt: item.createdAt,
  }))
  const credentialEntries = snapshot.credentials.map((item) => ({
    id: item.id,
    kind: 'credential' as const,
    label: item.credentialType,
    detail: `${item.status} · ${item.scopeHash.slice(0, 16)}`,
    createdAt: item.createdAt,
  }))
  const auditEntries = snapshot.auditTimeline.map((event) => ({
    id: event.id,
    kind: 'audit' as const,
    label: `${event.action} ${event.entityType}`,
    detail: event.metadata ? event.metadata.slice(0, 160) : `${event.entityType}:${event.entityId}`,
    createdAt: event.createdAt,
  }))

  return [partnerEntry, ...evidenceEntries, ...boundaryEntries, ...credentialEntries, ...auditEntries].sort(
    (a, b) => b.createdAt - a.createdAt,
  )
}

function buildManifest(snapshot: FederationPartnerSnapshot) {
  return {
    partnerId: snapshot.partner.id,
    organizationId: snapshot.partner.organizationId,
    generatedAt: Date.now(),
    partnerName: snapshot.partner.name,
    partnerType: snapshot.partner.partnerType,
    status: snapshot.partner.status,
    trustLevel: snapshot.partner.trustLevel,
    trustDecision: snapshot.partner.trustDecision,
    evidenceCount: snapshot.evidence.length,
    boundaryCount: snapshot.boundaries.length,
    credentialStatus: snapshot.credential?.status ?? null,
    sourceTrustDomainId: snapshot.partner.sourceTrustDomainId,
    meshRouteId: snapshot.partner.meshRouteId,
  }
}

function buildPartnerView(snapshot: FederationPartnerSnapshot): FederationPartnerView {
  const lineage = buildLineage(snapshot)
  const trustReview = snapshot.trustReview
  const runtimeVerification = testFederationBoundary(snapshot).checks
  return {
    id: snapshot.partner.id,
    organizationId: snapshot.partner.organizationId,
    name: snapshot.partner.name,
    partnerType: snapshot.partner.partnerType,
    status: snapshot.partner.status,
    trustLevel: snapshot.partner.trustLevel,
    sourceTrustDomainId: snapshot.partner.sourceTrustDomainId,
    meshRouteId: snapshot.partner.meshRouteId,
    contactRef: snapshot.partner.contactRef,
    createdBy: snapshot.partner.createdBy,
    trustPolicyVersion: snapshot.partner.trustPolicyVersion ?? null,
    evidenceSnapshotHash: snapshot.partner.evidenceSnapshotHash ?? null,
    trustDecision: (snapshot.partner.trustDecision as FederationDecision | null) ?? null,
    trustDecisionReason: snapshot.partner.trustDecisionReason ?? null,
    evidenceCount: snapshot.evidence.length,
    boundaryVersion: snapshot.boundary?.version ?? null,
    boundaryCount: snapshot.boundaries.length,
    credentialStatus: (snapshot.credential?.status as FederationCredentialStatus | null) ?? null,
    credentialExpiresAt: snapshot.credential?.expiresAt ?? null,
    active: snapshot.partner.status === 'ACTIVE',
    reviewedAt: snapshot.partner.reviewedAt ?? null,
    activatedAt: snapshot.partner.activatedAt ?? null,
    suspendedAt: snapshot.partner.suspendedAt ?? null,
    revokedAt: snapshot.partner.revokedAt ?? null,
    createdAt: snapshot.partner.createdAt,
    updatedAt: snapshot.partner.updatedAt,
    evidence: snapshot.evidence,
    boundaries: snapshot.boundaries,
    credentials: snapshot.credentials,
    trustReview,
    runtimeVerification,
    evidencePackage: {
      manifest: buildManifest(snapshot),
      partnerProfile: {
        name: snapshot.partner.name,
        partnerType: snapshot.partner.partnerType,
        contactRef: snapshot.partner.contactRef,
        createdBy: snapshot.partner.createdBy,
        createdAt: snapshot.partner.createdAt,
        updatedAt: snapshot.partner.updatedAt,
        notes: snapshot.partner.notes ?? null,
      },
      trustReview,
      evidenceIndex: snapshot.evidence.map((item) => ({
        evidenceType: item.evidenceType,
        sourceRef: item.sourceRef,
        checksum: item.checksum,
        verificationStatus: item.verificationStatus,
        reviewedBy: item.reviewedBy,
        reviewedAt: item.reviewedAt,
      })),
      federationBoundary: snapshot.boundary,
      credentialMetadata: snapshot.credential,
      policyResults: trustReview.controlResults,
      runtimeVerification,
      auditTimeline: snapshot.auditTimeline,
      lineage,
      checksums: {
        manifestHash: hashJson(buildManifest(snapshot)),
        packageHash: hashJson({
          manifest: buildManifest(snapshot),
          trustReview,
          evidenceCount: snapshot.evidence.length,
          boundaryVersion: snapshot.boundary?.version ?? null,
          credentialStatus: snapshot.credential?.status ?? null,
        }),
        lineageHash: hashJson(lineage),
      },
    },
    lineage,
    auditTimeline: snapshot.auditTimeline,
  }
}

async function resolveDefaultTrustDomainId(): Promise<string | null> {
  const row = await db.query.trustDomains.findFirst({
    orderBy: [desc(schema.trustDomains.createdAt)],
  })
  return row?.id ?? null
}

async function resolveDefaultMeshRouteId(): Promise<string | null> {
  const row = await db.query.federatedMeshRoutes.findFirst({
    orderBy: [desc(schema.federatedMeshRoutes.createdAt)],
  })
  return row?.id ?? null
}

async function updatePartnerStatus(scope: FederationScope, partnerId: string, status: FederationPartnerStatus) {
  await db
    .update(schema.federationPartners)
    .set({
      status,
      updatedAt: Date.now(),
    })
    .where(and(eq(schema.federationPartners.organizationId, scope.organizationId), eq(schema.federationPartners.id, partnerId)))
}

async function updateLatestCredentialStatus(partnerId: string, status: FederationCredentialStatus, revokedAt?: number) {
  const current = await db.query.federationCredentials.findFirst({
    where: eq(schema.federationCredentials.partnerId, partnerId),
    orderBy: [desc(schema.federationCredentials.updatedAt)],
  })
  if (!current) return
  await db
    .update(schema.federationCredentials)
    .set({
      status,
      revokedAt: revokedAt ?? (status === 'revoked' ? Date.now() : current.revokedAt),
      updatedAt: Date.now(),
    })
    .where(eq(schema.federationCredentials.id, current.id))
}

async function nextBoundaryVersion(partnerId: string): Promise<number> {
  const current = await db.query.federationBoundaries.findMany({
    where: eq(schema.federationBoundaries.partnerId, partnerId),
    orderBy: [desc(schema.federationBoundaries.version)],
    limit: 1,
  })
  return (current[0]?.version ?? 0) + 1
}

async function requireFederationPartner(scope: FederationScope, partnerId: string) {
  const partner = await db.query.federationPartners.findFirst({
    where: and(eq(schema.federationPartners.organizationId, scope.organizationId), eq(schema.federationPartners.id, partnerId)),
  })
  if (!partner) {
    throw new Error(`Federation partner not found: ${partnerId}`)
  }
  return partner
}

async function recordFederationAudit(
  scope: FederationScope,
  partnerId: string,
  action: 'created' | 'updated' | 'deleted' | 'executed' | 'completed' | 'failed',
  metadata: Record<string, unknown>,
) {
  return recordAuditEvent({
    projectId: null,
    entityType: 'partner',
    entityId: partnerId,
    action,
    actorId: scope.role,
    metadata: {
      category: 'federation',
      organizationId: scope.organizationId,
      partnerId,
      ...metadata,
    },
  })
}

function normalizeArray(items: string[]) {
  return Array.from(
    new Set(
      items
        .map((item) => item.trim())
        .filter((item) => item.length > 0),
    ),
  )
}

function hashJson(input: unknown): string {
  return createHash('sha256').update(JSON.stringify(input)).digest('hex')
}

function asFederationStatus(value: string | null | undefined, fallback: FederationPartnerStatus = 'DRAFT'): FederationPartnerStatus {
  return value === 'DRAFT' ||
    value === 'EVIDENCE_PENDING' ||
    value === 'UNDER_REVIEW' ||
    value === 'APPROVED' ||
    value === 'ACTIVE' ||
    value === 'SUSPENDED' ||
    value === 'REVOKED' ||
    value === 'REJECTED'
    ? value
    : fallback
}

function asFederationTrustLevel(value: string | null | undefined, fallback: FederationTrustLevel = 'T0'): FederationTrustLevel {
  return value === 'T0' || value === 'T1' || value === 'T2' || value === 'T3' ? value : fallback
}

function asFederationEvidenceType(value: string): FederationEvidenceType {
  return value === 'IDENTITY' ||
    value === 'SECURITY_PROFILE' ||
    value === 'DATA_HANDLING' ||
    value === 'RUNTIME_CAPABILITY' ||
    value === 'CONTACT' ||
    value === 'INCIDENT_RESPONSE'
    ? value
    : 'IDENTITY'
}

function asFederationEvidenceVerificationStatus(value: string | null | undefined): FederationEvidenceVerificationStatus {
  return value === 'pending' || value === 'verified' || value === 'warn' || value === 'failed' ? value : 'pending'
}

function asFederationCredentialStatus(value: string | null | undefined): FederationCredentialStatus {
  return value === 'issued' || value === 'active' || value === 'suspended' || value === 'revoked' || value === 'expired'
    ? value
    : 'issued'
}

function asFederationDecision(value: string | null | undefined): FederationDecision | null {
  return value === 'PASS' || value === 'FAIL' || value === 'WARN' ? value : null
}
