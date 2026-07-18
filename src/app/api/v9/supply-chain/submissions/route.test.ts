import { afterEach, describe, expect, it, vi } from 'vitest'

import { resetV8FeatureFlags } from '@/config/v8-features'
import { resetV9FeatureFlags } from '@/config/v9-features'

const supplyChainMocks = vi.hoisted(() => ({
  getCapabilitySupplyChainSnapshot: vi.fn(),
}))

vi.mock('@/server/v9/supply-chain', () => ({
  getCapabilitySupplyChainSnapshot: supplyChainMocks.getCapabilitySupplyChainSnapshot,
}))

import { GET as getSubmissions } from './route'

describe('/api/v9/supply-chain/submissions route', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_V9_FEATURES
    resetV8FeatureFlags()
    resetV9FeatureFlags()
    vi.clearAllMocks()
  })

  it('returns projected submission entries when V9 is enabled by default', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = ''
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    supplyChainMocks.getCapabilitySupplyChainSnapshot.mockResolvedValue({
      scope: { organizationId: 'org-disabled', role: 'admin' },
      query: '',
      summary: { partners: 0, approvedPartners: 0, revokedPartners: 0, capabilities: 0, skills: 0, industryPacks: 0 },
      partners: [],
      capabilities: [],
      submissions: [],
      selectedPartner: null,
      selectedCapability: null,
      facets: { partnerStatuses: [], capabilityTypes: [], lifecycleStatuses: [], visibilityBuckets: [] },
      references: { partnerSources: [], capabilitySources: [] },
    })

    const response = await getSubmissions(
      new Request('http://localhost/api/v9/supply-chain/submissions?orgId=org-disabled', {
        headers: { 'x-org-id': 'org-disabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(200)
    expect(supplyChainMocks.getCapabilitySupplyChainSnapshot).toHaveBeenCalled()
  })

  it('returns projected submission entries when both gates are enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'capabilitySupplyChainEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    supplyChainMocks.getCapabilitySupplyChainSnapshot.mockResolvedValue({
      scope: { organizationId: 'org-enabled', role: 'admin' },
      query: '',
      summary: {
        partners: 0,
        approvedPartners: 0,
        revokedPartners: 0,
        capabilities: 1,
        skills: 1,
        industryPacks: 0,
      },
      partners: [],
      capabilities: [],
      submissions: [
        {
          id: 'skill:skill-1',
          capabilityType: 'SKILL',
          name: 'Skill One',
          partnerLabel: 'global',
          sourceType: 'V8 Skill Evolution Registry',
          sourceId: 'skill-1',
          sourceVersion: 'current',
          reviewStatus: 'APPROVED',
          trustStatus: 'registry-backed',
          provenanceStatus: 'registry-backed',
          publishEligibility: 'eligible',
          installEligibility: 'projection-only',
          invokeEligibility: 'projection-only',
          submittedAt: 2,
          reviewedAt: 2,
          publishedAt: null,
          projectionGeneratedAt: 3,
          notes: 'Read-only submission projection',
        },
      ],
      selectedPartner: null,
      selectedCapability: null,
      facets: {
        partnerStatuses: [],
        capabilityTypes: ['SKILL'],
        lifecycleStatuses: ['PUBLISHED'],
        visibilityBuckets: ['global'],
      },
      references: {
        partnerSources: [],
        capabilitySources: [],
      },
    })

    const response = await getSubmissions(
      new Request('http://localhost/api/v9/supply-chain/submissions?orgId=org-enabled', {
        headers: { 'x-org-id': 'org-enabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(200)
    const body = (await response.json()) as { summary: { submissions: number }; submissions: Array<{ id: string }> }
    expect(body.summary.submissions).toBe(1)
    expect(body.submissions[0]?.id).toBe('skill:skill-1')
    expect(supplyChainMocks.getCapabilitySupplyChainSnapshot).toHaveBeenCalled()
  })
})
