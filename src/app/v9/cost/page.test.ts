import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

import { resetV8FeatureFlags } from '@/config/v8-features'
import { resetV9FeatureFlags } from '@/config/v9-features'
import type { CostBoundarySnapshot } from '@/server/v9/cost'

const serviceMocks = vi.hoisted(() => ({
  getCostBoundarySnapshot: vi.fn(),
}))

vi.mock('@/server/v9/cost', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/v9/cost')>()
  return {
    ...actual,
    getCostBoundarySnapshot: serviceMocks.getCostBoundarySnapshot,
  }
})

vi.mock('next/headers', () => ({
  headers: async () =>
    new Headers({
      'x-org-id': 'org-wp4',
      'x-org-role': 'admin',
    }),
}))

vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) =>
    createElement('a', { href, className }, children),
}))

import V9CostPage from './page'

describe('/v9/cost page', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_V9_FEATURES
    delete process.env.AGENTHUB_V9_GATE_OVERRIDES
    resetV8FeatureFlags()
    resetV9FeatureFlags()
    vi.clearAllMocks()
  })

  it('shows a locked gate when commercialization is disabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = ''
    process.env.AGENTHUB_V9_FEATURES = ''
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const element = await V9CostPage({})
    const html = renderToStaticMarkup(element)

    expect(html).toContain('Cost boundary route is locked')
    expect(html).toContain('v8.commercialization.enabled')
    expect(html).toContain('OFF')
    expect(serviceMocks.getCostBoundarySnapshot).not.toHaveBeenCalled()
  })

  it('shows a rejected scope when header and query organization values conflict', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'costBoundaryEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const element = await V9CostPage({ searchParams: Promise.resolve({ orgId: 'org-query', role: 'admin' }) })
    const html = renderToStaticMarkup(element)

    expect(html).toContain('Cost boundary scope is rejected')
    expect(html).toContain('Conflicting scope values')
    expect(serviceMocks.getCostBoundarySnapshot).not.toHaveBeenCalled()
  })

  it('shows a failure page when the snapshot load fails', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'costBoundaryEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    serviceMocks.getCostBoundarySnapshot.mockRejectedValueOnce(new Error('boom'))

    const element = await V9CostPage({ searchParams: Promise.resolve({ q: 'usage', projectId: 'project-1' }) })
    const html = renderToStaticMarkup(element)

    expect(html).toContain('Cost boundary projection failed')
    expect(html).toContain('Projection could not be loaded')
  })

  it('renders the cost boundary projection when both gates are enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'costBoundaryEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const snapshot = {
      scope: { organizationId: 'org-wp4', role: 'admin' },
      query: 'usage',
      projects: [
        {
          project: {
            id: 'project-1',
            ownerId: 'org-wp4',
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
          ownerId: 'org-wp4',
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
        executionCount: 1,
        usageEventCount: 1,
        budgetDecisionCount: 1,
        attributionCount: 1,
        lineageCount: 1,
        totalUsageQuantity: 2,
        totalCostMicros: 125000,
        totalBudgetLimitMicros: 200000,
        totalBudgetUsedMicros: 125000,
        totalBudgetRemainingMicros: 75000,
      },
      usageEvents: [
        {
          id: 'usage:execution-1',
          executionId: 'execution-1',
          projectId: 'project-1',
          projectName: 'Project One',
          taskId: 'task-1',
          approvalId: 'approval-1',
          callerOrganizationId: 'org-wp4',
          providerOrganizationId: 'org-provider',
          providerPartnerLabel: 'Partner One',
          partnerId: 'partner-1',
          capabilityId: 'cap-1',
          capabilityVersion: '1.0.0',
          quantity: 2,
          unit: 'execution_units',
          budgetDecisionId: 'bud-1',
          evidenceRef: 'artifact:artifact-1',
          createdAt: 10,
          summary: 'Task One',
        },
      ],
      budgetDecisions: [
        {
          id: 'bud-1',
          budgetId: 'bud-1',
          projectId: 'project-1',
          projectName: 'Project One',
          decision: 'within_budget',
          limitDisplay: '$0.200000',
          usedDisplay: '$0.125000',
          usagePercent: 62.5,
          recordedAmountMicros: 125000,
          ruleRef: 'commercialization:org-wp4:project-1:budget:bud-1',
          createdAt: 20,
          summary: 'Budget One · within budget',
        },
      ],
      costAttributions: [
        {
          id: 'attribution:cost-1',
          costId: 'cost-1',
          usageEventId: 'usage:execution-1',
          executionId: 'execution-1',
          projectId: 'project-1',
          projectName: 'Project One',
          callerOrganizationId: 'org-wp4',
          providerOrganizationId: 'org-provider',
          partnerId: 'partner-1',
          providerPartnerLabel: 'Partner One',
          capabilityId: 'cap-1',
          capabilityVersion: '1.0.0',
          amountMicros: 125000,
          currency: 'USD',
          attributionRule: 'project-bound -> execution-bound -> partner-bound -> capability-bound',
          budgetDecisionId: 'bud-1',
          evidenceRef: 'artifact:artifact-1',
          createdAt: 20,
          summary: 'openai · gpt-4o · 125000 micros',
        },
      ],
      lineage: [
        {
          id: 'lineage:usage:execution-1',
          usageEventId: 'usage:execution-1',
          executionId: 'execution-1',
          budgetDecisionId: 'bud-1',
          attributionId: 'attribution:cost-1',
          projectId: 'project-1',
          projectName: 'Project One',
          artifactRefs: ['artifact-1'],
          evidenceRefs: ['artifact:artifact-1'],
          disputeStatus: 'traceable',
          createdAt: 20,
          summary: 'execution-1 · 1 evidence refs',
        },
      ],
      selectedUsageEvent: null,
      selectedBudgetDecision: null,
      selectedCostAttribution: null,
      selectedLineage: null,
      references: {
        projectSources: [],
        executionSources: [],
        commercializationSources: [],
        costSources: [],
        budgetSources: [],
        evidenceSources: [],
        lineageSources: [],
      },
    } as unknown as CostBoundarySnapshot

    serviceMocks.getCostBoundarySnapshot.mockResolvedValue(snapshot)

    const element = await V9CostPage({ searchParams: Promise.resolve({ q: 'usage', projectId: 'project-1' }) })
    const html = renderToStaticMarkup(element)

    expect(html).toContain('Usage Metering, Budget Control, and Cost Attribution')
    expect(html).toContain('Usage events')
    expect(html).toContain('Budget decisions')
    expect(html).toContain('Cost attribution')
    expect(html).toContain('Project One')
    expect(serviceMocks.getCostBoundarySnapshot).toHaveBeenCalled()
  })
})
