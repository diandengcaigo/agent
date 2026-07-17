import { afterEach, describe, expect, it, vi } from 'vitest'

const serviceMocks = vi.hoisted(() => ({
  listFederationPartners: vi.fn(),
  getFederationPartnerView: vi.fn(),
  listIndustryPackCatalogView: vi.fn(),
  dbQueryAgentSkillsFindMany: vi.fn(),
}))

vi.mock('@/db/client', () => ({
  db: {
    query: {
      agentSkills: {
        findMany: serviceMocks.dbQueryAgentSkillsFindMany,
      },
    },
  },
  schema: {
    agentSkills: {
      updatedAt: 'agentSkills.updatedAt',
    },
  },
}))

vi.mock('@/server/v8/federation', () => ({
  listFederationPartners: serviceMocks.listFederationPartners,
  getFederationPartnerView: serviceMocks.getFederationPartnerView,
}))

vi.mock('@/server/v8/industry-packs', () => ({
  listIndustryPackCatalogView: serviceMocks.listIndustryPackCatalogView,
}))

import { getCapabilitySupplyChainSnapshot, getSupplyChainProvenanceRecord } from './supply-chain-service'

describe('capability supply-chain projection service', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('projects partners, skills, and packs without mutating source records', async () => {
    serviceMocks.listFederationPartners.mockResolvedValue({
      total: 1,
      active: 1,
      approved: 1,
      revoked: 0,
      partners: [
        {
          id: 'partner-1',
          organizationId: 'org-supply',
          name: 'Partner One',
          partnerType: 'external',
          status: 'APPROVED',
          trustLevel: 'T2',
          sourceTrustDomainId: 'trust-domain-1',
          meshRouteId: 'mesh-route-1',
          contactRef: 'partner@example.com',
          createdBy: 'admin',
          trustPolicyVersion: 'v1',
          evidenceSnapshotHash: 'abc123',
          trustDecision: 'PASS',
          trustDecisionReason: 'Trust passed',
          evidenceCount: 2,
          boundaryVersion: 3,
          boundaryCount: 1,
          credentialStatus: 'active',
          credentialExpiresAt: null,
          active: true,
          reviewedAt: 1,
          activatedAt: 2,
          suspendedAt: null,
          revokedAt: null,
          createdAt: 1,
          updatedAt: 2,
        },
      ],
    })
    serviceMocks.getFederationPartnerView.mockResolvedValue({
      id: 'partner-1',
      organizationId: 'org-supply',
      name: 'Partner One',
      partnerType: 'external',
      status: 'APPROVED',
      trustLevel: 'T2',
      sourceTrustDomainId: 'trust-domain-1',
      meshRouteId: 'mesh-route-1',
      contactRef: 'partner@example.com',
      createdBy: 'admin',
      trustPolicyVersion: 'v1',
      evidenceSnapshotHash: 'abc123',
      trustDecision: 'PASS',
      trustDecisionReason: 'Trust passed',
      evidenceCount: 2,
      boundaryVersion: 3,
      boundaryCount: 1,
      credentialStatus: 'active',
      credentialExpiresAt: null,
      active: true,
      reviewedAt: 1,
      activatedAt: 2,
      suspendedAt: null,
      revokedAt: null,
      createdAt: 1,
      updatedAt: 2,
      trustReview: {
        decision: 'PASS',
        decisionReason: 'Trust passed',
      },
      evidence: [{ id: 'e1' }],
      runtimeVerification: [],
      evidencePackage: {
        checksums: {
          packageHash: 'package-hash',
          manifestHash: 'manifest-hash',
          lineageHash: 'lineage-hash',
        },
      },
      auditTimeline: [{ id: 'audit-1' }],
    })
    serviceMocks.dbQueryAgentSkillsFindMany.mockResolvedValue([
      {
        id: 'skill-1',
        agentId: null,
        name: 'Review Skill',
        description: 'Review one',
        updatedAt: 3,
      },
    ])
    serviceMocks.listIndustryPackCatalogView.mockResolvedValue({
      catalog: [
        {
          id: 'pack-1',
          slug: 'software-delivery-pack',
          name: 'Software Delivery Pack',
          industry: 'software-delivery',
          description: 'Pack desc',
          publisher: 'AgentHub Built-in Packs',
          latestVersion: '1.0.0',
          status: 'ACTIVE',
          installMode: 'builtin',
          manifestHash: 'manifest-hash',
          checksum: 'checksum-hash',
          requiredCapabilities: [],
          components: [],
          evidenceRefs: [],
          templateRoute: '/projects/new',
          recommendedProjectName: 'Pack Pilot',
          recommendedProjectGoal: 'Validate pack projection',
          installPlan: 'Install pack',
          outOfScope: [],
        },
      ],
      installations: [
        {
          installation: {
            id: 'inst-1',
            organizationId: 'org-supply',
            packId: 'pack-1',
            packSlug: 'software-delivery-pack',
            packName: 'Software Delivery Pack',
            packVersion: '1.0.0',
            status: 'installed',
            installedBy: 'admin',
            installedAt: 4,
            activatedAt: null,
            deactivatedAt: null,
            uninstalledAt: null,
            manifestHash: 'manifest-hash',
            checksum: 'checksum-hash',
            componentRefs: [],
            sourceRefs: [],
            evidenceRef: 'pack:software-delivery-pack#1.0.0',
            installationPlan: 'Install pack',
            notes: null,
            createdAt: 4,
            updatedAt: 4,
          },
          pack: {
            id: 'pack-1',
            slug: 'software-delivery-pack',
            name: 'Software Delivery Pack',
            industry: 'software-delivery',
            description: 'Pack desc',
            publisher: 'AgentHub Built-in Packs',
            latestVersion: '1.0.0',
            status: 'ACTIVE',
            installMode: 'builtin',
            manifestHash: 'manifest-hash',
            checksum: 'checksum-hash',
            requiredCapabilities: [],
            components: [],
            evidenceRefs: [],
            templateRoute: '/projects/new',
            recommendedProjectName: 'Pack Pilot',
            recommendedProjectGoal: 'Validate pack projection',
            installPlan: 'Install pack',
            outOfScope: [],
          },
          validation: {
            status: 'PASS',
            packId: 'pack-1',
            packSlug: 'software-delivery-pack',
            packVersion: '1.0.0',
            organizationId: 'org-supply',
            role: 'admin',
            checks: [],
            warnings: [],
            evidenceRefs: [],
            installationPlan: 'Install pack',
            targetProjectTemplate: 'Pack Pilot',
          },
          isInstalled: true,
          isActive: false,
          evidence: {
            manifestHash: 'manifest-hash',
            checksum: 'checksum-hash',
            componentRefs: [],
            sourceRefs: [],
            evidenceRef: 'pack:software-delivery-pack#1.0.0',
          },
        },
      ],
    })

    const snapshot = await getCapabilitySupplyChainSnapshot({ organizationId: 'org-supply', role: 'admin' })

    expect(snapshot.summary.partners).toBe(1)
    expect(snapshot.summary.capabilities).toBe(2)
    expect(snapshot.partners[0]?.sourceType).toBe('V8 Federation')
    expect(snapshot.capabilities.some((item) => item.id === 'skill:skill-1')).toBe(true)
    expect(snapshot.capabilities.some((item) => item.id === 'pack:software-delivery-pack')).toBe(true)
    expect(snapshot.capabilities.find((item) => item.id === 'pack:software-delivery-pack')?.publishEligibility).toBe('eligible')
    expect(snapshot.capabilities.find((item) => item.id === 'skill:skill-1')?.trust.publisher).toBe('global')
    expect(snapshot.capabilities.find((item) => item.id === 'pack:software-delivery-pack')?.trust.issuer).toBe(
      'V8 Industry Pack Registry',
    )
  })

  it('returns provenance records for capabilities and partners', async () => {
    serviceMocks.listFederationPartners.mockResolvedValue({
      total: 1,
      active: 1,
      approved: 1,
      revoked: 0,
      partners: [
        {
          id: 'partner-1',
          organizationId: 'org-supply',
          name: 'Partner One',
          partnerType: 'external',
          status: 'APPROVED',
          trustLevel: 'T2',
          sourceTrustDomainId: 'trust-domain-1',
          meshRouteId: 'mesh-route-1',
          contactRef: 'partner@example.com',
          createdBy: 'admin',
          trustPolicyVersion: 'v1',
          evidenceSnapshotHash: 'abc123',
          trustDecision: 'PASS',
          trustDecisionReason: 'Trust passed',
          evidenceCount: 2,
          boundaryVersion: 3,
          boundaryCount: 1,
          credentialStatus: 'active',
          credentialExpiresAt: null,
          active: true,
          reviewedAt: 1,
          activatedAt: 2,
          suspendedAt: null,
          revokedAt: null,
          createdAt: 1,
          updatedAt: 2,
        },
      ],
    })
    serviceMocks.getFederationPartnerView.mockResolvedValue({
      id: 'partner-1',
      organizationId: 'org-supply',
      name: 'Partner One',
      partnerType: 'external',
      status: 'APPROVED',
      trustLevel: 'T2',
      sourceTrustDomainId: 'trust-domain-1',
      meshRouteId: 'mesh-route-1',
      contactRef: 'partner@example.com',
      createdBy: 'admin',
      trustPolicyVersion: 'v1',
      evidenceSnapshotHash: 'abc123',
      trustDecision: 'PASS',
      trustDecisionReason: 'Trust passed',
      evidenceCount: 2,
      boundaryVersion: 3,
      boundaryCount: 1,
      credentialStatus: 'active',
      credentialExpiresAt: null,
      active: true,
      reviewedAt: 1,
      activatedAt: 2,
      suspendedAt: null,
      revokedAt: null,
      createdAt: 1,
      updatedAt: 2,
      trustReview: {
        decision: 'PASS',
        decisionReason: 'Trust passed',
      },
      evidence: [{ id: 'e1' }],
      runtimeVerification: [],
      evidencePackage: {
        checksums: {
          packageHash: 'package-hash',
          manifestHash: 'manifest-hash',
          lineageHash: 'lineage-hash',
        },
      },
      auditTimeline: [{ id: 'audit-1' }],
    })
    serviceMocks.dbQueryAgentSkillsFindMany.mockResolvedValue([
      {
        id: 'skill-1',
        agentId: null,
        name: 'Review Skill',
        description: 'Review one',
        updatedAt: 3,
      },
    ])
    serviceMocks.listIndustryPackCatalogView.mockResolvedValue({
      catalog: [],
      installations: [],
    })

    const provenance = await getSupplyChainProvenanceRecord({ organizationId: 'org-supply', role: 'admin' }, 'partner-1')
    expect(provenance?.kind).toBe('partner')
    expect(provenance?.lineage).toContain('trust-review')
  })
})
