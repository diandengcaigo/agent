import { afterEach, describe, expect, it, vi } from 'vitest'

import { resetV8FeatureFlags } from '@/config/v8-features'
import { resetV9FeatureFlags } from '@/config/v9-features'

const supplyChainMocks = vi.hoisted(() => ({
  getCapabilitySupplyChainSnapshot: vi.fn(),
}))

vi.mock('@/server/v9/supply-chain', () => ({
  getCapabilitySupplyChainSnapshot: supplyChainMocks.getCapabilitySupplyChainSnapshot,
}))

import { GET as getSupplyChain } from './route'

describe('/api/v9/supply-chain route', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_V9_FEATURES
    resetV8FeatureFlags()
    resetV9FeatureFlags()
    vi.clearAllMocks()
  })

  it('returns the supply-chain snapshot when V9 is enabled by default', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = ''
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    supplyChainMocks.getCapabilitySupplyChainSnapshot.mockResolvedValue({
      scope: { organizationId: 'org-disabled', role: 'admin' },
      query: 'pack',
      summary: { partners: 0, approvedPartners: 0, revokedPartners: 0, capabilities: 0, skills: 0, industryPacks: 0 },
      partners: [],
      capabilities: [],
      selectedPartner: null,
      selectedCapability: null,
      facets: { partnerStatuses: [], capabilityTypes: [], lifecycleStatuses: [], visibilityBuckets: [] },
      references: { partnerSources: [], capabilitySources: [] },
    })

    const response = await getSupplyChain(
      new Request('http://localhost/api/v9/supply-chain?orgId=org-disabled&q=pack', {
        headers: { 'x-org-id': 'org-disabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(200)
    expect(supplyChainMocks.getCapabilitySupplyChainSnapshot).toHaveBeenCalled()
  })

  it('returns the supply-chain snapshot when both gates are enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'capabilitySupplyChainEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    supplyChainMocks.getCapabilitySupplyChainSnapshot.mockResolvedValue({
      scope: { organizationId: 'org-enabled', role: 'admin' },
      query: 'pack',
      summary: {
        partners: 1,
        approvedPartners: 1,
        revokedPartners: 0,
        capabilities: 1,
        skills: 1,
        industryPacks: 0,
      },
      partners: [],
      capabilities: [],
      selectedPartner: null,
      selectedCapability: null,
      facets: {
        partnerStatuses: ['APPROVED'],
        capabilityTypes: ['SKILL'],
        lifecycleStatuses: ['PUBLISHED'],
        visibilityBuckets: ['global'],
      },
      references: {
        partnerSources: [],
        capabilitySources: [],
      },
    })

    const response = await getSupplyChain(
      new Request('http://localhost/api/v9/supply-chain?orgId=org-enabled&q=pack', {
        headers: { 'x-org-id': 'org-enabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(200)
    const body = (await response.json()) as { summary: { partners: number }; query: string }
    expect(body.summary.partners).toBe(1)
    expect(body.query).toBe('pack')
    expect(supplyChainMocks.getCapabilitySupplyChainSnapshot).toHaveBeenCalled()
  })
})
