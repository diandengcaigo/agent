import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

import { resetV8FeatureFlags } from '@/config/v8-features'
import { resetV9FeatureFlags } from '@/config/v9-features'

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

vi.mock('next/headers', () => ({
  headers: async () =>
    new Headers({
      'x-org-id': 'org-wp5',
      'x-org-role': 'admin',
    }),
}))

vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) =>
    createElement('a', { href, className }, children),
}))

import V9SettlementPage from './page'

describe('/v9/settlement page', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_V9_FEATURES
    delete process.env.AGENTHUB_V9_GATE_OVERRIDES
    resetV8FeatureFlags()
    resetV9FeatureFlags()
    vi.clearAllMocks()
  })

  it('shows a locked gate when settlement is disabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = ''
    process.env.AGENTHUB_V9_FEATURES = ''
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const html = renderToStaticMarkup(await V9SettlementPage({}))

    expect(html).toContain('Settlement route is locked')
    expect(html).toContain('v8.commercialization.enabled')
    expect(html).toContain('v8.federation.enabled')
    expect(html).toContain('v9.partnerSettlement.enabled')
    expect(html).toContain('OFF')
    expect(service.getPartnerSettlementSnapshot).not.toHaveBeenCalled()
  })

  it('renders the projection when all gates are enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true,federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'partnerSettlementEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    service.getPartnerSettlementSnapshot.mockResolvedValue({
      scope: { organizationId: 'org-wp5', role: 'admin' },
      query: 'settlement',
      projects: [
        {
          project: {
            id: 'project-1',
            ownerId: 'org-wp5',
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
          ownerId: 'org-wp5',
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
      settlementDrafts: [
        {
          id: 'settlement-draft:settlement-1',
          projectId: 'project-1',
          projectName: 'Project One',
          partnerId: 'partner-1',
          partnerName: 'Partner One',
          settlementStatus: 'ready',
          eligibilityStatus: 'eligible',
          eligibilityReasons: [],
          amountMicros: 250000,
          currency: 'USD',
          usageUnits: 3,
          evidenceRef: 'settlement:one',
          lineageRef: 'lineage:one',
          costLineageRef: 'cost-lineage:cost-1',
          traceChain: ['settlement:settlement-1', 'cost:cost-1', 'partner:partner-1'],
          updatedAt: 20,
          summary: 'Partner One · ready · eligible · $0.250000 · 3 usage units',
        },
      ],
      reputationSignals: [
        {
          id: 'reputation:partner-1',
          partnerId: 'partner-1',
          partnerName: 'Partner One',
          trustLevel: 'T2',
          partnerStatus: 'APPROVED',
          signal: 'positive',
          reason: 'Partner trust and evidence support a positive signal',
          evidenceCount: 2,
          settlementDraftCount: 1,
          updatedAt: 20,
          summary: 'Partner One · positive · T2 · 1 settlement drafts',
        },
      ],
      renewalSignals: [
        {
          id: 'renewal:partner-1',
          partnerId: 'partner-1',
          partnerName: 'Partner One',
          credentialStatus: 'active',
          signal: 'renew',
          reason: 'Commercial activity and evidence support renewal review',
          evidenceCount: 2,
          settlementDraftCount: 1,
          trustDecision: 'PASS',
          updatedAt: 20,
          summary: 'Partner One · renew · active · 1 settlement drafts',
        },
      ],
      lifecycleFeedback: [
        {
          id: 'feedback:settlement:settlement-1',
          partnerId: 'partner-1',
          partnerName: 'Partner One',
          feedbackType: 'settlement',
          sourceRef: 'lineage:one',
          evidenceRef: 'settlement:one',
          status: 'ready',
          createdAt: 20,
          summary: 'Partner One · settlement ready · $0.250000',
        },
      ],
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
    })

    const html = renderToStaticMarkup(
      await V9SettlementPage({
        searchParams: Promise.resolve({ q: 'settlement', projectId: 'project-1' }),
      }),
    )

    expect(html).toContain('Partner Settlement, Reputation, and Renewal')
    expect(html).toContain('Settlement drafts')
    expect(html).toContain('Reputation')
    expect(html).toContain('Renewal')
    expect(html).toContain('Lifecycle feedback')
    expect(html).toContain('Partner One')
    expect(html).toContain('Evidence-backed settlement rationale')
    expect(html).toContain('Reputation and renewal exception states')
    expect(service.getPartnerSettlementSnapshot).toHaveBeenCalled()
  })
})
