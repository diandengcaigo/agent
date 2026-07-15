import { afterEach, describe, expect, it, vi } from 'vitest'

import { resetV8FeatureFlags } from '@/config/v8-features'
import { resetV9FeatureFlags } from '@/config/v9-features'
import type { PartnerSettlementSnapshot } from '@/server/v9/partner-settlement'

const service = vi.hoisted(() => ({
  getPartnerSettlementSnapshot: vi.fn(),
}))

vi.mock('@/server/v9/partner-settlement', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/v9/partner-settlement')>()
  return {
    ...actual,
    getPartnerSettlementSnapshot: service.getPartnerSettlementSnapshot,
  }
})

import { GET } from './route'

describe('/api/v9/settlement route', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_V9_FEATURES
    delete process.env.AGENTHUB_V9_GATE_OVERRIDES
    resetV8FeatureFlags()
    resetV9FeatureFlags()
    vi.clearAllMocks()
  })

  it('returns 404 until all gates are enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = ''
    process.env.AGENTHUB_V9_FEATURES = ''
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const response = await GET(
      new Request('http://localhost/api/v9/settlement?orgId=org-disabled&q=settlement', {
        headers: { 'x-org-id': 'org-disabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(404)
    expect(service.getPartnerSettlementSnapshot).not.toHaveBeenCalled()
  })

  it('returns 403 when the organization scope conflicts', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true,federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'partnerSettlementEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const response = await GET(
      new Request('http://localhost/api/v9/settlement?orgId=org-query&role=admin', {
        headers: { 'x-org-id': 'org-header', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'Organization scope mismatch' })
    expect(service.getPartnerSettlementSnapshot).not.toHaveBeenCalled()
  })

  it('returns the settlement snapshot when all gates are enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true,federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'partnerSettlementEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const snapshot = {
      scope: { organizationId: 'org-enabled', role: 'admin' },
      query: 'settlement',
      projects: [],
      selectedProject: null,
      summary: {
        projectCount: 0,
        settlementDraftCount: 1,
        reputationSignalCount: 1,
        renewalSignalCount: 1,
        lifecycleFeedbackCount: 1,
        partnerCount: 1,
        totalSettlementAmountMicros: 250000,
        eligibleSettlementCount: 1,
        reviewRequiredSettlementCount: 0,
        blockedSettlementCount: 0,
        revokedSettlementCount: 0,
        deprecatedCapabilitySettlementCount: 0,
        costEvidenceMismatchCount: 0,
        staleAttributionSettlementCount: 0,
        expiredApprovalCount: 0,
      },
      settlementDrafts: [],
      reputationSignals: [],
      renewalSignals: [],
      lifecycleFeedback: [],
      selectedSettlementDraft: null,
      selectedReputationSignal: null,
      selectedRenewalSignal: null,
      selectedLifecycleFeedback: null,
      references: {
        projectSources: [],
        commercializationSources: [],
        costSources: [],
        partnerSources: [],
        evidenceSources: [],
        lineageSources: [],
      },
    } as unknown as PartnerSettlementSnapshot

    service.getPartnerSettlementSnapshot.mockResolvedValue(snapshot)

    const response = await GET(
      new Request('http://localhost/api/v9/settlement?orgId=org-enabled&q=settlement', {
        headers: { 'x-org-id': 'org-enabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(200)
    const body = (await response.json()) as { summary: { settlementDraftCount: number }; query: string }
    expect(body.summary.settlementDraftCount).toBe(1)
    expect(body.query).toBe('settlement')
    expect(service.getPartnerSettlementSnapshot).toHaveBeenCalled()
  })

  it('returns 500 when the snapshot load fails', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true,federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'partnerSettlementEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    service.getPartnerSettlementSnapshot.mockRejectedValueOnce(new Error('boom'))

    const response = await GET(
      new Request('http://localhost/api/v9/settlement?orgId=org-enabled&q=settlement', {
        headers: { 'x-org-id': 'org-enabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'Partner settlement projection failed' })
  })
})
