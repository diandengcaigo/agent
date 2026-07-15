import { afterEach, describe, expect, it, vi } from 'vitest'

import { resetV8FeatureFlags } from '@/config/v8-features'
import { resetV9FeatureFlags } from '@/config/v9-features'
import type { CustomerValidationSnapshot } from '@/server/v9/customer-validation'

const service = vi.hoisted(() => ({
  getCustomerValidationSnapshot: vi.fn(),
}))

vi.mock('@/server/v9/customer-validation', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/v9/customer-validation')>()
  return {
    ...actual,
    getCustomerValidationSnapshot: service.getCustomerValidationSnapshot,
  }
})

import { GET } from './route'

describe('/api/v9/validation route', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_V9_FEATURES
    delete process.env.AGENTHUB_V9_GATE_OVERRIDES
    resetV8FeatureFlags()
    resetV9FeatureFlags()
    vi.clearAllMocks()
  })

  it('returns 404 until the gates are enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = ''
    process.env.AGENTHUB_V9_FEATURES = ''
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const response = await GET(
      new Request('http://localhost/api/v9/validation?orgId=org-disabled&q=validation', {
        headers: { 'x-org-id': 'org-disabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(404)
    expect(service.getCustomerValidationSnapshot).not.toHaveBeenCalled()
  })

  it('returns 403 when the organization scope conflicts', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true,federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'customerValidationEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const response = await GET(
      new Request('http://localhost/api/v9/validation?orgId=org-query&role=admin', {
        headers: { 'x-org-id': 'org-header', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'Organization scope mismatch' })
    expect(service.getCustomerValidationSnapshot).not.toHaveBeenCalled()
  })

  it('returns the validation snapshot when the gates are enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true,federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'customerValidationEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const snapshot = {
      scope: { organizationId: 'org-enabled', role: 'admin' },
      query: 'validation',
      projects: [],
      selectedProject: null,
      summary: {
        projectCount: 1,
        validationRecordCount: 1,
        partnerFeedbackCount: 1,
        adoptionSignalCount: 1,
        evidenceReviewCount: 1,
        operationsCount: 1,
        readyValidationCount: 1,
        reviewRequiredValidationCount: 0,
        blockedValidationCount: 0,
        partnerCount: 1,
        totalExecutionEvidenceCount: 2,
        totalCostMicros: 125000,
        totalSettlementAmountMicros: 250000,
      },
      validationRecords: [],
      partnerFeedback: [],
      adoptionSignals: [],
      evidenceReviews: [],
      operations: [],
      selectedValidationRecord: null,
      selectedPartnerFeedback: null,
      selectedAdoptionSignal: null,
      selectedEvidenceReview: null,
      selectedOperation: null,
      references: {
        projectSources: [],
        executionSources: [],
        commercializationSources: [],
        costSources: [],
        settlementSources: [],
        partnerSources: [],
        evidenceSources: [],
      },
    } as unknown as CustomerValidationSnapshot

    service.getCustomerValidationSnapshot.mockResolvedValue(snapshot)

    const response = await GET(
      new Request('http://localhost/api/v9/validation?orgId=org-enabled&q=validation', {
        headers: { 'x-org-id': 'org-enabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(200)
    const body = (await response.json()) as { summary: { validationRecordCount: number }; query: string }
    expect(body.summary.validationRecordCount).toBe(1)
    expect(body.query).toBe('validation')
    expect(service.getCustomerValidationSnapshot).toHaveBeenCalled()
  })

  it('returns 500 when the snapshot load fails', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true,federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'customerValidationEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    service.getCustomerValidationSnapshot.mockRejectedValueOnce(new Error('boom'))

    const response = await GET(
      new Request('http://localhost/api/v9/validation?orgId=org-enabled&q=validation', {
        headers: { 'x-org-id': 'org-enabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'Customer validation projection failed' })
  })
})
