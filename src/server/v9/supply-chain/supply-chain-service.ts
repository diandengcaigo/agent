import { desc } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { FederationPartnerSummary, FederationPartnerView, FederationRole } from '@/server/v8/federation'
import { getFederationPartnerView, listFederationPartners } from '@/server/v8/federation'
import { listIndustryPackCatalogView } from '@/server/v8/industry-packs'
import { buildPackTrustMetadata, buildSkillTrustMetadata, type CapabilityTrustMetadata } from '@/server/v9/capability-trust-metadata'

export type SupplyChainRole = FederationRole

export interface SupplyChainScope {
  organizationId: string
  role: SupplyChainRole
}

export interface SupplyChainQuery {
  query?: string
  partnerId?: string
  capabilityId?: string
  partnerStatus?: string
  capabilityType?: string
  lifecycleStatus?: string
  visibility?: string
  trustStatus?: string
  publishEligibility?: string
  installEligibility?: string
  invokeEligibility?: string
}

export interface SupplyChainSubmissionEntry {
  id: string
  capabilityType: 'SKILL' | 'INDUSTRY_PACK'
  name: string
  partnerLabel: string
  sourceType: string
  sourceId: string
  sourceVersion: string
  reviewStatus: string
  trustStatus: string
  provenanceStatus: string
  publishEligibility: string
  installEligibility: string
  invokeEligibility: string
  submittedAt: number
  reviewedAt: number
  publishedAt: number | null
  projectionGeneratedAt: number
  notes: string
}

export interface SupplyChainSummary {
  partners: number
  approvedPartners: number
  revokedPartners: number
  capabilities: number
  skills: number
  industryPacks: number
}

export interface SupplyChainPartnerEntry {
  id: string
  organizationId: string
  name: string
  partnerType: string
  status: FederationPartnerSummary['status']
  trustLevel: FederationPartnerSummary['trustLevel']
  trustDecision: FederationPartnerSummary['trustDecision']
  trustDecisionReason: FederationPartnerSummary['trustDecisionReason']
  trustPolicyVersion: string | null
  evidenceCount: number
  boundaryVersion: number | null
  credentialStatus: FederationPartnerSummary['credentialStatus']
  sourceTrustDomainId: string | null
  meshRouteId: string | null
  sourceType: string
  sourceVersion: string
  sourceUpdatedAt: number
  projectionGeneratedAt: number
  createdAt: number
  updatedAt: number
}

export interface SupplyChainCapabilityEntry {
  id: string
  capabilityType: 'SKILL' | 'INDUSTRY_PACK'
  name: string
  description: string
  version: string
  lifecycleStatus: string
  visibility: string
  trustStatus: string
  publishEligibility: string
  installEligibility: string
  invokeEligibility: string
  dataClassification: string
  runtimeBoundary: string
  evidenceRequirement: string
  provenanceStatus: string
  sourceType: string
  sourceId: string
  sourceVersion: string
  sourceUpdatedAt: number
  projectionGeneratedAt: number
  sourceSystem: string
  sourceReference: string
  ownerLabel: string
  installationStatus: string | null
  trust: CapabilityTrustMetadata
  updatedAt: number
}

export interface SupplyChainSnapshot {
  scope: SupplyChainScope
  query: string
  summary: SupplyChainSummary
  partners: SupplyChainPartnerEntry[]
  capabilities: SupplyChainCapabilityEntry[]
  submissions: SupplyChainSubmissionEntry[]
  selectedPartner: FederationPartnerView | null
  selectedCapability: SupplyChainCapabilityEntry | null
  facets: {
    partnerStatuses: string[]
    capabilityTypes: Array<'SKILL' | 'INDUSTRY_PACK'>
    lifecycleStatuses: string[]
    visibilityBuckets: string[]
  }
  references: {
    partnerSources: string[]
    capabilitySources: string[]
  }
}

export interface SupplyChainProvenanceRecord {
  id: string
  kind: 'partner' | 'capability'
  title: string
  sourceType: string
  sourceReference: string
  sourceVersion: string
  sourceUpdatedAt: number
  projectionGeneratedAt: number
  trustStatus: string
  lifecycleStatus: string
  evidenceStatus: string
  relatedPartnerId: string | null
  relatedCapabilityType: 'SKILL' | 'INDUSTRY_PACK' | null
  lineage: string[]
}

export async function getCapabilitySupplyChainSnapshot(
  scope: SupplyChainScope,
  input: SupplyChainQuery = {},
): Promise<SupplyChainSnapshot> {
  const query = normalizeQuery(input.query)
  const projectionGeneratedAt = Date.now()

  const partnerSummary = await listFederationPartners(scope)
  const partnerViews = partnerSummary.partners.map((partner) => mapPartnerEntry(partner, projectionGeneratedAt))
  const selectedPartner = input.partnerId?.trim() ? await getFederationPartnerView(scope, input.partnerId.trim()) : null

  const skillRows = await db.query.agentSkills.findMany({
    orderBy: [desc(schema.agentSkills.updatedAt)],
    limit: 200,
  })
  const packView = await listIndustryPackCatalogView({ organizationId: scope.organizationId, role: scope.role })

  const capabilities = [
    ...skillRows.map((row) => mapSkillCapability(row, projectionGeneratedAt)),
    ...packView.catalog.map((pack) => mapPackCapability(pack, packView.installations, projectionGeneratedAt)),
  ]
  const submissions = capabilities.map((capability) => mapSubmissionEntry(capability, projectionGeneratedAt))

  const filteredPartners = partnerViews.filter((partner) =>
    matchesTextFilters(partner, query, [
      'name',
      'partnerType',
      'status',
      'trustLevel',
      'trustDecisionReason',
      'sourceTrustDomainId',
      'meshRouteId',
      'sourceVersion',
    ]) &&
    matchesExactFilter(partner.status, input.partnerStatus),
  )
  const filteredCapabilities = capabilities.filter((capability) =>
    matchesTextFilters(capability, query, [
      'name',
      'description',
      'version',
      'capabilityType',
      'sourceSystem',
      'ownerLabel',
      'installationStatus',
      'trustStatus',
      'provenanceStatus',
    ]) &&
    matchesExactFilter(capability.capabilityType, input.capabilityType) &&
    matchesExactFilter(capability.lifecycleStatus, input.lifecycleStatus) &&
    matchesExactFilter(capability.visibility, input.visibility) &&
    matchesExactFilter(capability.trustStatus, input.trustStatus) &&
    matchesExactFilter(capability.publishEligibility, input.publishEligibility) &&
    matchesExactFilter(capability.installEligibility, input.installEligibility) &&
    matchesExactFilter(capability.invokeEligibility, input.invokeEligibility),
  )

  const visibleSelectedPartner =
    selectedPartner && filteredPartners.some((entry) => entry.id === selectedPartner.id) ? selectedPartner : null
  const visibleSelectedCapability = input.capabilityId?.trim()
    ? filteredCapabilities.find((entry) => entry.id === input.capabilityId?.trim()) ??
      capabilities.find((entry) => entry.id === input.capabilityId?.trim()) ??
      null
    : null

  return {
    scope,
    query,
    summary: {
      partners: filteredPartners.length,
      approvedPartners: filteredPartners.filter((item) => item.status === 'APPROVED' || item.status === 'ACTIVE').length,
      revokedPartners: filteredPartners.filter((item) => item.status === 'REVOKED').length,
      capabilities: filteredCapabilities.length,
      skills: filteredCapabilities.filter((item) => item.capabilityType === 'SKILL').length,
      industryPacks: filteredCapabilities.filter((item) => item.capabilityType === 'INDUSTRY_PACK').length,
    },
    partners: filteredPartners,
    capabilities: filteredCapabilities,
    submissions,
    selectedPartner: visibleSelectedPartner,
    selectedCapability: visibleSelectedCapability,
    facets: {
      partnerStatuses: uniqueValues(partnerViews.map((item) => item.status)),
      capabilityTypes: uniqueValues(capabilities.map((item) => item.capabilityType)) as Array<'SKILL' | 'INDUSTRY_PACK'>,
      lifecycleStatuses: uniqueValues(capabilities.map((item) => item.lifecycleStatus)),
      visibilityBuckets: uniqueValues(capabilities.map((item) => item.visibility)),
    },
    references: {
      partnerSources: [
        'src/server/v8/federation/federation-service.ts',
        'src/db/schema.ts#federation_partners',
        'src/db/schema.ts#federation_partner_evidence',
        'src/db/schema.ts#federation_boundaries',
        'src/db/schema.ts#federation_credentials',
      ],
      capabilitySources: [
        'src/server/skill-service.ts',
        'src/server/v8/industry-packs/industry-pack-service.ts',
        'src/db/schema.ts#agent_skills',
        'src/db/schema.ts#industry_pack_installations',
      ],
    },
  }
}

export async function getSupplyChainProvenanceRecord(
  scope: SupplyChainScope,
  id: string,
): Promise<SupplyChainProvenanceRecord | null> {
  const normalizedId = id.trim()
  if (!normalizedId) return null

  const snapshot = await getCapabilitySupplyChainSnapshot(scope, { capabilityId: normalizedId, partnerId: normalizedId })
  const capability = snapshot.capabilities.find((entry) => entry.id === normalizedId) ?? null
  if (capability) {
    return {
      id: capability.id,
      kind: 'capability',
      title: capability.name,
      sourceType: capability.sourceType,
      sourceReference: capability.sourceReference,
      sourceVersion: capability.sourceVersion,
      sourceUpdatedAt: capability.sourceUpdatedAt,
      projectionGeneratedAt: capability.projectionGeneratedAt,
      trustStatus: capability.trustStatus,
      lifecycleStatus: capability.lifecycleStatus,
      evidenceStatus: capability.evidenceRequirement,
      relatedPartnerId: null,
      relatedCapabilityType: capability.capabilityType,
      lineage: [capability.sourceSystem, capability.sourceReference, capability.provenanceStatus],
    }
  }

  const partner = snapshot.selectedPartner
  if (!partner || partner.id !== normalizedId) return null

  return {
    id: partner.id,
    kind: 'partner',
    title: partner.name,
    sourceType: 'V8 Federation',
    sourceReference: `partner:${partner.id}`,
    sourceVersion: partner.trustPolicyVersion ?? 'v1',
    sourceUpdatedAt: partner.updatedAt,
    projectionGeneratedAt: Date.now(),
    trustStatus: partner.trustDecision ?? partner.status,
    lifecycleStatus: partner.status,
    evidenceStatus: `${partner.evidence.length} evidence records`,
    relatedPartnerId: partner.id,
    relatedCapabilityType: null,
    lineage: ['V8 Federation', 'trust-review', 'boundary', 'credential'],
  }
}

function mapPartnerEntry(partner: FederationPartnerSummary, projectionGeneratedAt: number): SupplyChainPartnerEntry {
  return {
    id: partner.id,
    organizationId: partner.organizationId,
    name: partner.name,
    partnerType: partner.partnerType,
    status: partner.status,
    trustLevel: partner.trustLevel,
    trustDecision: partner.trustDecision,
    trustDecisionReason: partner.trustDecisionReason,
    trustPolicyVersion: partner.trustPolicyVersion,
    evidenceCount: partner.evidenceCount,
    boundaryVersion: partner.boundaryVersion,
    credentialStatus: partner.credentialStatus,
    sourceTrustDomainId: partner.sourceTrustDomainId,
    meshRouteId: partner.meshRouteId,
    sourceType: 'V8 Federation',
    sourceVersion: partner.trustPolicyVersion ?? 'v1',
    sourceUpdatedAt: partner.updatedAt,
    projectionGeneratedAt,
    createdAt: partner.createdAt,
    updatedAt: partner.updatedAt,
  }
}

function mapSkillCapability(
  row: {
    id: string
    agentId: string | null
    name: string
    description: string
    updatedAt: number
  },
  projectionGeneratedAt: number,
): SupplyChainCapabilityEntry {
  const visibility = row.agentId ? 'agent-bound' : 'global'
  const lifecycleStatus = row.agentId ? 'UNDER_REVIEW' : 'PUBLISHED'
  return {
    id: `skill:${row.id}`,
    capabilityType: 'SKILL',
    name: row.name,
    description: row.description,
    version: 'current',
    lifecycleStatus,
    visibility,
    trustStatus: row.agentId ? 'agent-bound' : 'registry-backed',
    publishEligibility: row.agentId ? 'review-required' : 'eligible',
    installEligibility: 'projection-only',
    invokeEligibility: 'projection-only',
    dataClassification: 'internal',
    runtimeBoundary: 'V8 Skill Evolution Registry',
    evidenceRequirement: 'registry record and usage lineage',
    provenanceStatus: row.agentId ? 'agent-bound' : 'registry-backed',
    sourceType: 'V8 Skill Evolution Registry',
    sourceId: row.id,
    sourceVersion: 'current',
    sourceUpdatedAt: row.updatedAt,
    projectionGeneratedAt,
    sourceSystem: 'V8 Skill Evolution Registry',
    sourceReference: `skill:${row.id}`,
    ownerLabel: row.agentId ?? 'global',
    installationStatus: null,
    trust: buildSkillTrustMetadata(row),
    updatedAt: row.updatedAt,
  }
}

function mapPackCapability(
  pack: Awaited<ReturnType<typeof listIndustryPackCatalogView>>['catalog'][number],
  installations: Awaited<ReturnType<typeof listIndustryPackCatalogView>>['installations'],
  projectionGeneratedAt: number,
): SupplyChainCapabilityEntry {
  const installation = installations.find((item) => item.pack.slug === pack.slug)
  const lifecycleStatus = derivePackLifecycleStatus(installation)
  return {
    id: `pack:${pack.slug}`,
    capabilityType: 'INDUSTRY_PACK',
    name: pack.name,
    description: pack.description,
    version: pack.latestVersion,
    lifecycleStatus,
    visibility: 'builtin',
    trustStatus: installation ? installation.validation.status : 'catalog-backed',
    publishEligibility: derivePackPublishEligibility(installation),
    installEligibility: derivePackInstallEligibility(installation),
    invokeEligibility: derivePackInvokeEligibility(installation),
    dataClassification: 'internal',
    runtimeBoundary: 'V8 Industry Pack Registry',
    evidenceRequirement: 'manifest, checksum, and installation evidence',
    provenanceStatus: installation ? installation.installation.status : 'catalog-only',
    sourceType: 'V8 Industry Pack Registry',
    sourceId: pack.slug,
    sourceVersion: pack.latestVersion,
    sourceUpdatedAt: installation?.installation.updatedAt ?? 0,
    projectionGeneratedAt,
    sourceSystem: 'V8 Industry Pack Registry',
    sourceReference: `pack:${pack.slug}@${pack.latestVersion}`,
    ownerLabel: pack.publisher,
    installationStatus: installation?.installation.status ?? 'not installed',
    trust: buildPackTrustMetadata(pack, installation),
    updatedAt: installation?.installation.updatedAt ?? 0,
  }
}

function mapSubmissionEntry(
  capability: SupplyChainCapabilityEntry,
  projectionGeneratedAt: number,
): SupplyChainSubmissionEntry {
  return {
    id: capability.id,
    capabilityType: capability.capabilityType,
    name: capability.name,
    partnerLabel: capability.ownerLabel || 'NOT_DECLARED',
    sourceType: capability.sourceType,
    sourceId: capability.sourceId,
    sourceVersion: capability.sourceVersion,
    reviewStatus: normalizeSubmissionReviewStatus(capability.lifecycleStatus),
    trustStatus: capability.trustStatus,
    provenanceStatus: capability.provenanceStatus,
    publishEligibility: capability.publishEligibility,
    installEligibility: capability.installEligibility,
    invokeEligibility: capability.invokeEligibility,
    submittedAt: capability.sourceUpdatedAt || capability.projectionGeneratedAt,
    reviewedAt: capability.sourceUpdatedAt || capability.projectionGeneratedAt,
    publishedAt: capability.lifecycleStatus === 'PUBLISHED' ? capability.sourceUpdatedAt || capability.projectionGeneratedAt : null,
    projectionGeneratedAt,
    notes: capability.lifecycleStatus === 'REVOKED' ? 'Source record revoked' : 'Read-only submission projection',
  }
}

function normalizeQuery(query?: string): string {
  return query?.trim().toLowerCase() ?? ''
}

function matchesTextFilters<T extends object>(item: T, query: string, fields: Array<keyof T>): boolean {
  if (!query) return true
  return fields.some((field) => {
    const value = (item as Record<string, unknown>)[field as string]
    return typeof value === 'string' && value.toLowerCase().includes(query)
  })
}

function matchesExactFilter(value: string | undefined | null, expected?: string) {
  if (!expected) return true
  return value?.trim().toLowerCase() === expected.trim().toLowerCase()
}

function derivePackLifecycleStatus(
  installation: Awaited<ReturnType<typeof listIndustryPackCatalogView>>['installations'][number] | undefined,
): 'PUBLISHED' | 'APPROVED' | 'DEPRECATED' | 'REVOKED' {
  if (!installation) return 'PUBLISHED'
  switch (installation.installation.status) {
    case 'active':
      return 'PUBLISHED'
    case 'installed':
      return 'APPROVED'
    case 'inactive':
      return 'DEPRECATED'
    case 'uninstalled':
      return 'REVOKED'
    default:
      return 'APPROVED'
  }
}

function derivePackPublishEligibility(
  installation: Awaited<ReturnType<typeof listIndustryPackCatalogView>>['installations'][number] | undefined,
): string {
  if (!installation) return 'catalog-only'
  switch (installation.installation.status) {
    case 'active':
    case 'installed':
      return 'eligible'
    case 'inactive':
      return 'review-required'
    case 'uninstalled':
      return 'blocked'
    default:
      return 'eligible'
  }
}

function derivePackInstallEligibility(
  installation: Awaited<ReturnType<typeof listIndustryPackCatalogView>>['installations'][number] | undefined,
): string {
  if (!installation) return 'eligible'
  switch (installation.installation.status) {
    case 'active':
    case 'installed':
      return 'installed'
    case 'inactive':
      return 'deprecated'
    case 'uninstalled':
      return 'revoked'
    default:
      return 'eligible'
  }
}

function derivePackInvokeEligibility(
  installation: Awaited<ReturnType<typeof listIndustryPackCatalogView>>['installations'][number] | undefined,
): string {
  if (!installation) return 'projection-only'
  switch (installation.installation.status) {
    case 'active':
      return 'active in source registry'
    case 'installed':
      return 'projection-only'
    case 'inactive':
      return 'deprecated'
    case 'uninstalled':
      return 'blocked'
    default:
      return 'projection-only'
  }
}

function normalizeSubmissionReviewStatus(lifecycleStatus: string): string {
  switch (lifecycleStatus) {
    case 'DRAFT':
      return 'NOT_SUBMITTED'
    case 'UNDER_REVIEW':
      return 'UNDER_REVIEW'
    case 'APPROVED':
      return 'APPROVED'
    case 'PUBLISHED':
      return 'PUBLISHED'
    case 'SUSPENDED':
      return 'SUSPENDED'
    case 'DEPRECATED':
      return 'DEPRECATED'
    case 'REVOKED':
      return 'REVOKED'
    default:
      return 'UNKNOWN'
  }
}

function uniqueValues(values: string[]): string[] {
  return Array.from(new Set(values.filter((value) => value.length > 0))).sort((a, b) => a.localeCompare(b))
}
