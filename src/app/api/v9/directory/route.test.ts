import { afterEach, describe, expect, it, vi } from 'vitest'

import { resetV8FeatureFlags } from '@/config/v8-features'
import { resetV9FeatureFlags } from '@/config/v9-features'

const directoryMocks = vi.hoisted(() => ({
  getFederatedDirectorySnapshot: vi.fn(),
}))

vi.mock('@/server/v9/directory', () => ({
  getFederatedDirectorySnapshot: directoryMocks.getFederatedDirectorySnapshot,
}))

import { GET as getDirectory } from './route'

describe('/api/v9/directory route', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_V9_FEATURES
    resetV8FeatureFlags()
    resetV9FeatureFlags()
    vi.clearAllMocks()
  })

  it('returns the directory snapshot when V9 is enabled by default', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = ''
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    directoryMocks.getFederatedDirectorySnapshot.mockResolvedValue({
      scope: { organizationId: 'org-disabled', role: 'admin' },
      query: 'partner',
      summary: { partners: 0, approvedPartners: 0, revokedPartners: 0, capabilities: 0, skills: 0, industryPacks: 0 },
      partners: [],
      capabilities: [],
      selectedPartner: null,
      selectedCapability: null,
      facets: { partnerStatuses: [], capabilityTypes: [], visibilityBuckets: [] },
      references: { partnerSources: [], capabilitySources: [] },
    })

    const response = await getDirectory(
      new Request('http://localhost/api/v9/directory?orgId=org-disabled&q=partner', {
        headers: { 'x-org-id': 'org-disabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(200)
    expect(directoryMocks.getFederatedDirectorySnapshot).toHaveBeenCalled()
  })

  it('returns the directory snapshot when both gates are enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'federatedDirectoryEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    directoryMocks.getFederatedDirectorySnapshot.mockResolvedValue({
      scope: { organizationId: 'org-enabled', role: 'admin' },
      query: 'partner',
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
        visibilityBuckets: ['global'],
      },
      references: {
        partnerSources: [],
        capabilitySources: [],
      },
    })

    const response = await getDirectory(
      new Request('http://localhost/api/v9/directory?orgId=org-enabled&q=partner', {
        headers: { 'x-org-id': 'org-enabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(200)
    const body = (await response.json()) as { summary: { partners: number }; query: string }
    expect(body.summary.partners).toBe(1)
    expect(body.query).toBe('partner')
    expect(directoryMocks.getFederatedDirectorySnapshot).toHaveBeenCalled()
  })
})
