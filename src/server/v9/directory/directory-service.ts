import { desc } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { FederationPartnerSummary, FederationPartnerView, FederationRole } from '@/server/v8/federation'
import { getFederationPartnerView, listFederationPartners } from '@/server/v8/federation'
import { listIndustryPackCatalogView } from '@/server/v8/industry-packs'
import { buildPackTrustMetadata, buildSkillTrustMetadata, type CapabilityTrustMetadata } from '@/server/v9/capability-trust-metadata'

export type DirectoryRole = FederationRole

export interface FederatedDirectoryScope {
  organizationId: string
  role: DirectoryRole
}

export interface FederatedDirectoryQuery {
  query?: string
  partnerId?: string
  capabilityId?: string
  partnerStatus?: string
  capabilityType?: string
  capabilityStatus?: string
  visibility?: string
  installEligibility?: string
  invokeEligibility?: string
}

export interface FederatedDirectorySummary {
  partners: number
  approvedPartners: number
  revokedPartners: number
  capabilities: number
  skills: number
  industryPacks: number
}

export interface FederatedDirectoryPartnerEntry {
  id: string
  organizationId: string
  name: string
  partnerType: string
  status: FederationPartnerSummary['status']
  trustLevel: FederationPartnerSummary['trustLevel']
  trustDecision: FederationPartnerSummary['trustDecision']
  trustDecisionReason: FederationPartnerSummary['trustDecisionReason']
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

export interface FederatedDirectoryCapabilityEntry {
  id: string
  capabilityType: 'SKILL' | 'INDUSTRY_PACK'
  name: string
  description: string
  version: string
  lifecycleStatus: string
  visibility: string
  trustRequirement: string
  installEligibility: string
  invokeEligibility: string
  dataClassification: string
  runtimeBoundary: string
  evidenceRequirement: string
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

export interface FederatedDirectorySnapshot {
  scope: FederatedDirectoryScope
  query: string
  summary: FederatedDirectorySummary
  partners: FederatedDirectoryPartnerEntry[]
  capabilities: FederatedDirectoryCapabilityEntry[]
  selectedPartner: FederationPartnerView | null
  selectedCapability: FederatedDirectoryCapabilityEntry | null
  facets: {
    partnerStatuses: string[]
    capabilityTypes: Array<'SKILL' | 'INDUSTRY_PACK'>
    visibilityBuckets: string[]
  }
  references: {
    partnerSources: string[]
    capabilitySources: string[]
  }
}

export async function getFederatedDirectorySnapshot(
  scope: FederatedDirectoryScope,
  input: FederatedDirectoryQuery = {},
): Promise<FederatedDirectorySnapshot> {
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

  const filteredPartners = partnerViews.filter((partner) =>
    matchesTextFilters(partner, query, ['name', 'partnerType', 'status', 'trustLevel', 'trustDecisionReason', 'sourceTrustDomainId', 'meshRouteId']) &&
    matchesExactFilter(partner.status, input.partnerStatus),
  )
  const filteredCapabilities = capabilities.filter((capability) =>
    matchesTextFilters(capability, query, ['name', 'description', 'version', 'capabilityType', 'sourceSystem', 'ownerLabel', 'installationStatus']) &&
    matchesExactFilter(capability.capabilityType, input.capabilityType) &&
    matchesExactFilter(capability.lifecycleStatus, input.capabilityStatus) &&
    matchesExactFilter(capability.visibility, input.visibility) &&
    matchesExactFilter(capability.installEligibility, input.installEligibility) &&
    matchesExactFilter(capability.invokeEligibility, input.invokeEligibility),
  )

  const visibleSelectedPartner = selectedPartner && filteredPartners.some((entry) => entry.id === selectedPartner.id) ? selectedPartner : null
  const visibleSelectedCapability = input.capabilityId?.trim()
    ? filteredCapabilities.find((entry) => entry.id === input.capabilityId?.trim()) ??
      capabilities.find((entry) => entry.id === input.capabilityId?.trim()) ??
      null
    : null

  const filteredPartnerSummary = {
    partners: filteredPartners.length,
    approvedPartners: filteredPartners.filter((item) => item.status === 'APPROVED' || item.status === 'ACTIVE').length,
    revokedPartners: filteredPartners.filter((item) => item.status === 'REVOKED').length,
    capabilities: filteredCapabilities.length,
    skills: filteredCapabilities.filter((item) => item.capabilityType === 'SKILL').length,
    industryPacks: filteredCapabilities.filter((item) => item.capabilityType === 'INDUSTRY_PACK').length,
  }

  const summary: FederatedDirectorySummary = filteredPartnerSummary

  return {
    scope,
    query,
    summary,
    partners: filteredPartners,
    capabilities: filteredCapabilities,
    selectedPartner: visibleSelectedPartner,
    selectedCapability: visibleSelectedCapability,
    facets: {
      partnerStatuses: uniqueValues(partnerViews.map((item) => item.status)),
      capabilityTypes: uniqueValues(capabilities.map((item) => item.capabilityType)) as Array<'SKILL' | 'INDUSTRY_PACK'>,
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

function mapPartnerEntry(partner: FederationPartnerSummary, projectionGeneratedAt: number): FederatedDirectoryPartnerEntry {
  return {
    id: partner.id,
    organizationId: partner.organizationId,
    name: partner.name,
    partnerType: partner.partnerType,
    status: partner.status,
    trustLevel: partner.trustLevel,
    trustDecision: partner.trustDecision,
    trustDecisionReason: partner.trustDecisionReason,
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

function mapSkillCapability(row: {
  id: string
  agentId: string | null
  name: string
  description: string
  updatedAt: number
}, projectionGeneratedAt: number): FederatedDirectoryCapabilityEntry {
  const visibility = row.agentId ? 'agent-bound' : 'global'
  return {
    id: `skill:${row.id}`,
    capabilityType: 'SKILL',
    name: row.name,
    description: row.description,
    version: 'current',
    lifecycleStatus: row.agentId ? 'UNDER_REVIEW' : 'PUBLISHED',
    visibility,
    trustRequirement: row.agentId ? 'agent-bound registry review' : 'global registry review',
    installEligibility: 'projection-only',
    invokeEligibility: 'projection-only',
    dataClassification: 'internal',
    runtimeBoundary: 'V8 Skill Evolution Registry',
    evidenceRequirement: 'registry record and usage lineage',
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
): FederatedDirectoryCapabilityEntry {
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
    trustRequirement: 'manifest checksum and component lineage',
    installEligibility: derivePackInstallEligibility(installation),
    invokeEligibility: derivePackInvokeEligibility(installation),
    dataClassification: 'internal',
    runtimeBoundary: 'V8 Industry Pack Registry',
    evidenceRequirement: 'manifest, checksum, and installation evidence',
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

function uniqueValues(values: string[]): string[] {
  return Array.from(new Set(values.filter((value) => value.length > 0))).sort((a, b) => a.localeCompare(b))
}
