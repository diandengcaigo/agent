import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

import { resetV8FeatureFlags } from '@/config/v8-features'
import { resetV9FeatureFlags } from '@/config/v9-features'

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

vi.mock('next/headers', () => ({
  headers: async () =>
    new Headers({
      'x-org-id': 'org-wp6',
      'x-org-role': 'admin',
    }),
}))

vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) =>
    createElement('a', { href, className }, children),
}))

import V9ValidationPage from './page'

describe('/v9/validation page', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_V9_FEATURES
    delete process.env.AGENTHUB_V9_GATE_OVERRIDES
    resetV8FeatureFlags()
    resetV9FeatureFlags()
    vi.clearAllMocks()
  })

  it('shows a locked gate when validation is disabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = ''
    process.env.AGENTHUB_V9_FEATURES = ''
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const html = renderToStaticMarkup(await V9ValidationPage({}))

    expect(html).toContain('Validation route is locked')
    expect(html).toContain('v8.commercialization.enabled')
    expect(html).toContain('v8.federation.enabled')
    expect(html).toContain('v9.customerValidation.enabled')
    expect(service.getCustomerValidationSnapshot).not.toHaveBeenCalled()
  })

  it('renders the projection when all gates are enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true,federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'customerValidationEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    service.getCustomerValidationSnapshot.mockResolvedValue({
      scope: { organizationId: 'org-wp6', role: 'admin' },
      query: 'validation',
      projects: [
        {
          project: {
            id: 'project-1',
            ownerId: 'org-wp6',
            name: 'Project One',
            goal: 'goal',
            status: 'EXECUTING',
            createdAt: 1,
            updatedAt: 20,
            version: 1,
          },
          conversationTitle: 'Conversation One',
          taskCount: 1,
          readyTaskCount: 1,
          blockedTaskCount: 0,
          runningTaskCount: 0,
          pendingApprovalCount: 0,
          eventCount: 1,
          latestEventAt: 20,
          artifactCount: 1,
        },
      ],
      selectedProject: {
        project: {
          id: 'project-1',
          ownerId: 'org-wp6',
          name: 'Project One',
          goal: 'goal',
          status: 'EXECUTING',
          createdAt: 1,
          updatedAt: 20,
          version: 1,
        },
        conversationTitle: 'Conversation One',
        taskCount: 1,
        readyTaskCount: 1,
        blockedTaskCount: 0,
        runningTaskCount: 0,
        pendingApprovalCount: 0,
        eventCount: 1,
        latestEventAt: 20,
        artifactCount: 1,
      },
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
      validationRecords: [
        {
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
          traceChain: ['partner:partner-1', 'settlement:settlement-1'],
          updatedAt: 20,
          summary: 'Partner One · ready · adopted · traceable · aligned',
        },
      ],
      partnerFeedback: [
        {
          id: 'feedback:partner-1',
          partnerId: 'partner-1',
          partnerName: 'Partner One',
          feedbackStatus: 'ACTIVE',
          trustLevel: 'T2',
          evidenceCount: 3,
          summary: 'Partner One · ACTIVE · T2 · 3 evidence refs',
          updatedAt: 20,
        },
      ],
      adoptionSignals: [
        {
          id: 'adoption:partner-1',
          partnerId: 'partner-1',
          partnerName: 'Partner One',
          adoptionSignal: 'adopted',
          executionEvidenceCount: 2,
          costEvidenceCount: 1,
          settlementDraftCount: 1,
          reason: 'Capability adoption is supported by execution and cost evidence',
          updatedAt: 20,
          summary: 'Partner One · adopted · 2 execution evidence refs',
        },
      ],
      evidenceReviews: [
        {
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
      ],
      operations: [
        {
          id: 'operations:project-1',
          projectId: 'project-1',
          projectName: 'Project One',
          dashboardStatus: 'healthy',
          readyCount: 1,
          reviewRequiredCount: 0,
          blockedCount: 0,
          executionEvidenceCount: 2,
          costEvidenceCount: 1,
          settlementCount: 1,
          partnerCount: 1,
          summary: 'Project One · healthy · 1 ready / 0 review / 0 blocked',
          updatedAt: 20,
        },
      ],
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
        traceChain: ['partner:partner-1', 'settlement:settlement-1'],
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
      selectedOperation: {
        id: 'operations:project-1',
        projectId: 'project-1',
        projectName: 'Project One',
        dashboardStatus: 'healthy',
        readyCount: 1,
        reviewRequiredCount: 0,
        blockedCount: 0,
        executionEvidenceCount: 2,
        costEvidenceCount: 1,
        settlementCount: 1,
        partnerCount: 1,
        summary: 'Project One · healthy · 1 ready / 0 review / 0 blocked',
        updatedAt: 20,
      },
      references: {
        projectSources: [],
        executionSources: [],
        commercializationSources: [],
        costSources: [],
        settlementSources: [],
        partnerSources: [],
        evidenceSources: [],
      },
    })

    const html = renderToStaticMarkup(
      await V9ValidationPage({
        searchParams: Promise.resolve({ q: 'validation', projectId: 'project-1' }),
      }),
    )

    expect(html).toContain('Customer Validation and Network Operations')
    expect(html).toContain('Validation records')
    expect(html).toContain('Partner feedback')
    expect(html).toContain('Capability adoption')
    expect(html).toContain('Evidence review')
    expect(html).toContain('Network operations')
    expect(html).toContain('Validation history and trend')
    expect(html).toContain('Project One')
    expect(service.getCustomerValidationSnapshot).toHaveBeenCalled()
  })

  it('renders the selected validation detail path', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true,federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'customerValidationEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    service.getCustomerValidationSnapshot.mockResolvedValue({
      scope: { organizationId: 'org-wp6', role: 'admin' },
      query: 'validation',
      projects: [
        {
          project: {
            id: 'project-1',
            ownerId: 'org-wp6',
            name: 'Project One',
            goal: 'goal',
            status: 'EXECUTING',
            createdAt: 1,
            updatedAt: 20,
            version: 1,
          },
          conversationTitle: 'Conversation One',
          taskCount: 1,
          readyTaskCount: 1,
          blockedTaskCount: 0,
          runningTaskCount: 0,
          pendingApprovalCount: 0,
          eventCount: 1,
          latestEventAt: 20,
          artifactCount: 1,
        },
      ],
      selectedProject: {
        project: {
          id: 'project-1',
          ownerId: 'org-wp6',
          name: 'Project One',
          goal: 'goal',
          status: 'EXECUTING',
          createdAt: 1,
          updatedAt: 20,
          version: 1,
        },
        conversationTitle: 'Conversation One',
        taskCount: 1,
        readyTaskCount: 1,
        blockedTaskCount: 0,
        runningTaskCount: 0,
        pendingApprovalCount: 0,
        eventCount: 1,
        latestEventAt: 20,
        artifactCount: 1,
      },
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
      validationRecords: [
        {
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
          traceChain: ['partner:partner-1', 'settlement:settlement-1'],
          updatedAt: 20,
          summary: 'Partner One · ready · adopted · traceable · aligned',
        },
      ],
      partnerFeedback: [
        {
          id: 'feedback:partner-1',
          partnerId: 'partner-1',
          partnerName: 'Partner One',
          feedbackStatus: 'ACTIVE',
          trustLevel: 'T2',
          evidenceCount: 3,
          summary: 'Partner One · ACTIVE · T2 · 3 evidence refs',
          updatedAt: 20,
        },
      ],
      adoptionSignals: [
        {
          id: 'adoption:partner-1',
          partnerId: 'partner-1',
          partnerName: 'Partner One',
          adoptionSignal: 'adopted',
          executionEvidenceCount: 2,
          costEvidenceCount: 1,
          settlementDraftCount: 1,
          reason: 'Capability adoption is supported by execution and cost evidence',
          updatedAt: 20,
          summary: 'Partner One · adopted · 2 execution evidence refs',
        },
      ],
      evidenceReviews: [
        {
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
      ],
      operations: [
        {
          id: 'operations:project-1',
          projectId: 'project-1',
          projectName: 'Project One',
          dashboardStatus: 'healthy',
          readyCount: 1,
          reviewRequiredCount: 0,
          blockedCount: 0,
          executionEvidenceCount: 2,
          costEvidenceCount: 1,
          settlementCount: 1,
          partnerCount: 1,
          summary: 'Project One · healthy · 1 ready / 0 review / 0 blocked',
          updatedAt: 20,
        },
      ],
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
        traceChain: ['partner:partner-1', 'settlement:settlement-1'],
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
      selectedOperation: {
        id: 'operations:project-1',
        projectId: 'project-1',
        projectName: 'Project One',
        dashboardStatus: 'healthy',
        readyCount: 1,
        reviewRequiredCount: 0,
        blockedCount: 0,
        executionEvidenceCount: 2,
        costEvidenceCount: 1,
        settlementCount: 1,
        partnerCount: 1,
        summary: 'Project One · healthy · 1 ready / 0 review / 0 blocked',
        updatedAt: 20,
      },
      references: {
        projectSources: [],
        executionSources: [],
        commercializationSources: [],
        costSources: [],
        settlementSources: [],
        partnerSources: [],
        evidenceSources: [],
      },
    })

    const html = renderToStaticMarkup(
      await V9ValidationPage({
        searchParams: Promise.resolve({ q: 'validation', projectId: 'project-1', validationRecordId: 'validation:partner-1' }),
      }),
    )

    expect(html).toContain('Validation lifecycle and exception state')
    expect(html).toContain('Open detail path')
    expect(html).toContain('Project: Project One')
    expect(service.getCustomerValidationSnapshot).toHaveBeenCalled()
  })
})
