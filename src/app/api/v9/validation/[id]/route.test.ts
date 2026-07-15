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

describe('/api/v9/validation/[id] route', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_V9_FEATURES
    delete process.env.AGENTHUB_V9_GATE_OVERRIDES
    resetV8FeatureFlags()
    resetV9FeatureFlags()
    vi.clearAllMocks()
  })

  it('returns the validation detail payload', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true,federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'customerValidationEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    service.getCustomerValidationSnapshot.mockResolvedValue({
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
      selectedValidationRecord: {
        id: 'validation:partner-1',
        projectId: 'project-1',
        projectName: 'Project One',
        partnerId: 'partner-1',
        partnerName: 'Partner One',
        validationState: 'ready',
        partnerFeedbackStatus: 'ACTIVE',
        capabilityAdoptionSignal: 'adopted',
        evidenceReviewStatus: 'traceable',
        exceptionState: 'none',
        costUsageStatus: 'aligned',
        renewalSignal: 'renew',
        networkOperationsStatus: 'healthy',
        reasons: [],
        evidenceRef: 'validation:evidence:1',
        lineageRef: 'validation:lineage:1',
        traceChain: ['partner:partner-1'],
        updatedAt: 20,
        summary: 'Partner One · ready · adopted · traceable · aligned',
      },
      selectedPartnerFeedback: null,
      selectedAdoptionSignal: null,
      selectedEvidenceReview: {
        id: 'evidence:validation:partner-1',
        partnerId: 'partner-1',
        partnerName: 'Partner One',
        reviewStatus: 'traceable',
        exceptionState: 'none',
        evidenceRef: 'validation:evidence:1',
        lineageRef: 'validation:lineage:1',
        executionEvidenceRef: 'execution:1',
        costLineageRef: 'cost-lineage:1',
        settlementLineageRef: 'settlement-lineage:1',
        traceChain: ['validation:validation:partner-1'],
        summary: 'Partner One · ready · execution:1',
        updatedAt: 20,
      },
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
    } as unknown as CustomerValidationSnapshot)

    const response = await GET(
      new Request('http://localhost/api/v9/validation/validation:partner-1?orgId=org-enabled&role=admin', {
        headers: { 'x-org-id': 'org-enabled', 'x-org-role': 'admin' },
      }),
      { params: Promise.resolve({ id: 'validation:partner-1' }) },
    )

    expect(response.status).toBe(200)
    const body = (await response.json()) as { validationRecord: { id: string; exceptionState: string } }
    expect(body.validationRecord.id).toBe('validation:partner-1')
    expect(body.validationRecord.exceptionState).toBe('none')
  })

  it('returns 404 when the record does not exist', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true,federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'customerValidationEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    service.getCustomerValidationSnapshot.mockResolvedValue({
      scope: { organizationId: 'org-enabled', role: 'admin' },
      query: 'validation',
      projects: [],
      selectedProject: null,
      summary: {
        projectCount: 0,
        validationRecordCount: 0,
        partnerFeedbackCount: 0,
        adoptionSignalCount: 0,
        evidenceReviewCount: 0,
        operationsCount: 0,
        readyValidationCount: 0,
        reviewRequiredValidationCount: 0,
        blockedValidationCount: 0,
        partnerCount: 0,
        totalExecutionEvidenceCount: 0,
        totalCostMicros: 0,
        totalSettlementAmountMicros: 0,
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
    } as unknown as CustomerValidationSnapshot)

    const response = await GET(
      new Request('http://localhost/api/v9/validation/missing?orgId=org-enabled&role=admin', {
        headers: { 'x-org-id': 'org-enabled', 'x-org-role': 'admin' },
      }),
      { params: Promise.resolve({ id: 'missing' }) },
    )

    expect(response.status).toBe(404)
  })
})
