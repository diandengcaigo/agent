import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

import { resetV8FeatureFlags } from '@/config/v8-features'
import { resetV9FeatureFlags } from '@/config/v9-features'

const directoryMocks = vi.hoisted(() => ({
  getFederatedDirectorySnapshot: vi.fn(),
}))

vi.mock('@/server/v9/directory', () => ({
  getFederatedDirectorySnapshot: directoryMocks.getFederatedDirectorySnapshot,
}))

vi.mock('next/headers', () => ({
  headers: async () =>
    new Headers({
      'x-org-id': 'org-wp1',
      'x-org-role': 'admin',
    }),
}))

vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) =>
    createElement('a', { href, className }, children),
}))

import V9DirectoryPage from './page'

describe('/v9/directory page', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_V9_FEATURES
    resetV8FeatureFlags()
    resetV9FeatureFlags()
    vi.clearAllMocks()
  })

  it('shows a locked gate when federation is disabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = ''
    process.env.AGENTHUB_V9_FEATURES = ''
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const element = await V9DirectoryPage({})
    const html = renderToStaticMarkup(element)

    expect(html).toContain('Directory route is locked')
    expect(html).toContain('v8.federation.enabled')
    expect(html).toContain('OFF')
    expect(directoryMocks.getFederatedDirectorySnapshot).not.toHaveBeenCalled()
  })

  it('renders the directory projection when federation is enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'federatedDirectoryEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    directoryMocks.getFederatedDirectorySnapshot.mockResolvedValue({
      scope: { organizationId: 'org-wp1', role: 'admin' },
      query: 'partner',
      summary: {
        partners: 1,
        approvedPartners: 1,
        revokedPartners: 0,
        capabilities: 2,
        skills: 1,
        industryPacks: 1,
      },
      partners: [
        {
          id: 'partner-1',
          organizationId: 'org-wp1',
          name: 'Partner One',
          partnerType: 'external',
          status: 'APPROVED',
          trustLevel: 'T2',
          trustDecision: 'PASS',
          trustDecisionReason: 'Passes trust review',
          evidenceCount: 3,
          boundaryVersion: 1,
          credentialStatus: 'active',
          sourceTrustDomainId: 'trust-domain-1',
          meshRouteId: 'mesh-route-1',
          sourceType: 'V8 Federation',
          sourceVersion: 'v1',
          sourceUpdatedAt: 2,
          projectionGeneratedAt: 3,
          createdAt: 1,
          updatedAt: 2,
        },
      ],
      capabilities: [
        {
          id: 'skill:skill-1',
          capabilityType: 'SKILL',
          name: 'Skill One',
          description: 'Skill desc',
          version: 'current',
          lifecycleStatus: 'PUBLISHED',
          visibility: 'global',
          trustRequirement: 'registry',
          installEligibility: 'projection-only',
          invokeEligibility: 'projection-only',
          dataClassification: 'internal',
          runtimeBoundary: 'V8 Skill Evolution Registry',
          evidenceRequirement: 'registry record and usage lineage',
          sourceSystem: 'V8 Skill Evolution Registry',
          sourceReference: 'skill:skill-1',
          ownerLabel: 'global',
          installationStatus: null,
          sourceType: 'V8 Skill Evolution Registry',
          sourceId: 'skill-1',
          sourceVersion: 'current',
          sourceUpdatedAt: 2,
          projectionGeneratedAt: 3,
          trust: {
            publisher: 'global',
            issuer: 'V8 Skill Evolution Registry',
            artifactDigest: 'skill-digest-1',
            verificationStatus: 'verified',
            revocationStatus: 'active',
            evidenceRefs: ['skill:skill-1'],
            versionTrustChain: ['skill:skill-1@current'],
          },
          updatedAt: 2,
        },
        {
          id: 'pack:software-delivery-pack',
          capabilityType: 'INDUSTRY_PACK',
          name: 'Software Delivery Pack',
          description: 'Pack desc',
          version: '1.0.0',
          lifecycleStatus: 'ACTIVE',
          visibility: 'builtin',
          trustRequirement: 'manifest checksum and component lineage',
          installEligibility: 'eligible',
          invokeEligibility: 'projection-only',
          dataClassification: 'internal',
          runtimeBoundary: 'V8 Industry Pack Registry',
          evidenceRequirement: 'manifest, checksum, and installation evidence',
          sourceSystem: 'V8 Industry Pack Registry',
          sourceReference: 'pack:software-delivery-pack@1.0.0',
          ownerLabel: 'AgentHub Built-in Packs',
          installationStatus: 'not installed',
          sourceType: 'V8 Industry Pack Registry',
          sourceId: 'software-delivery-pack',
          sourceVersion: '1.0.0',
          sourceUpdatedAt: 3,
          projectionGeneratedAt: 3,
          trust: {
            publisher: 'AgentHub Built-in Packs',
            issuer: 'V8 Industry Pack Registry',
            artifactDigest: 'manifest-hash',
            verificationStatus: 'verified',
            revocationStatus: 'active',
            evidenceRefs: ['pack:software-delivery-pack@1.0.0'],
            versionTrustChain: ['pack:software-delivery-pack@1.0.0'],
          },
          updatedAt: 3,
        },
      ],
      selectedPartner: null,
      selectedCapability: {
        id: 'pack:software-delivery-pack',
        capabilityType: 'INDUSTRY_PACK',
        name: 'Software Delivery Pack',
        description: 'Pack desc',
        version: '1.0.0',
        lifecycleStatus: 'ACTIVE',
        visibility: 'builtin',
        trustRequirement: 'manifest checksum and component lineage',
        installEligibility: 'eligible',
        invokeEligibility: 'projection-only',
        dataClassification: 'internal',
        runtimeBoundary: 'V8 Industry Pack Registry',
        evidenceRequirement: 'manifest, checksum, and installation evidence',
        sourceSystem: 'V8 Industry Pack Registry',
        sourceReference: 'pack:software-delivery-pack@1.0.0',
        ownerLabel: 'AgentHub Built-in Packs',
        installationStatus: 'not installed',
        sourceType: 'V8 Industry Pack Registry',
        sourceId: 'software-delivery-pack',
        sourceVersion: '1.0.0',
        sourceUpdatedAt: 3,
        projectionGeneratedAt: 3,
        trust: {
          publisher: 'AgentHub Built-in Packs',
          issuer: 'V8 Industry Pack Registry',
          artifactDigest: 'manifest-hash',
          verificationStatus: 'verified',
          revocationStatus: 'active',
          evidenceRefs: ['pack:software-delivery-pack@1.0.0'],
          versionTrustChain: ['pack:software-delivery-pack@1.0.0'],
        },
        updatedAt: 3,
      },
      facets: {
        partnerStatuses: ['APPROVED'],
        capabilityTypes: ['SKILL', 'INDUSTRY_PACK'],
        visibilityBuckets: ['builtin', 'global'],
      },
      references: {
        partnerSources: ['src/server/v8/federation/federation-service.ts'],
        capabilitySources: ['src/server/skill-service.ts', 'src/server/v8/industry-packs/industry-pack-service.ts'],
      },
    })

    const element = await V9DirectoryPage({ searchParams: Promise.resolve({ q: 'partner' }) })
    const html = renderToStaticMarkup(element)

    expect(html).toContain('Federated Partner and Capability Directory')
    expect(html).toContain('Partner and capability tabs')
    expect(html).toContain('Partners')
    expect(html).toContain('Capabilities')
    expect(html).toContain('Partner One')
    expect(html).toContain('Capability sources')
    expect(html).toContain('Trust bundle')
    expect(html).toContain('verification verified')
    expect(html).toContain('Software Delivery Pack')
    expect(directoryMocks.getFederatedDirectorySnapshot).toHaveBeenCalled()
  })

  it('renders the directory projection when V9 is enabled by default', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = ''
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const element = await V9DirectoryPage({})
    const html = renderToStaticMarkup(element)

    expect(html).toContain('Federated Partner and Capability Directory')
    expect(html).toContain('Partner and capability tabs')
    expect(html).toContain('Partners')
    expect(html).toContain('Capabilities')
    expect(directoryMocks.getFederatedDirectorySnapshot).toHaveBeenCalled()
  })
})
