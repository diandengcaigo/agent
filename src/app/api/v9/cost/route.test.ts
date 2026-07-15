import { afterEach, describe, expect, it, vi } from 'vitest'

import { resetV8FeatureFlags } from '@/config/v8-features'
import { resetV9FeatureFlags } from '@/config/v9-features'
import type { CostBoundarySnapshot } from '@/server/v9/cost'

const costMocks = vi.hoisted(() => ({
  getCostBoundarySnapshot: vi.fn(),
}))

vi.mock('@/server/v9/cost', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/v9/cost')>()
  return {
    ...actual,
    getCostBoundarySnapshot: costMocks.getCostBoundarySnapshot,
  }
})

import { GET } from './route'
import { GET as getUsageDetail } from './usage/[id]/route'

describe('/api/v9/cost route', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_V9_FEATURES
    delete process.env.AGENTHUB_V9_GATE_OVERRIDES
    resetV8FeatureFlags()
    resetV9FeatureFlags()
    vi.clearAllMocks()
  })

  it('returns 404 until both gates are enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = ''
    process.env.AGENTHUB_V9_FEATURES = ''
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const response = await GET(
      new Request('http://localhost/api/v9/cost?orgId=org-disabled&q=usage', {
        headers: { 'x-org-id': 'org-disabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(404)
    expect(costMocks.getCostBoundarySnapshot).not.toHaveBeenCalled()
  })

  it('returns 403 when the organization scope conflicts', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'costBoundaryEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const response = await GET(
      new Request('http://localhost/api/v9/cost?orgId=org-query&role=admin', {
        headers: { 'x-org-id': 'org-header', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'Organization scope mismatch' })
    expect(costMocks.getCostBoundarySnapshot).not.toHaveBeenCalled()
  })

  it('returns 403 when the role scope conflicts', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'costBoundaryEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const response = await GET(
      new Request('http://localhost/api/v9/cost?orgId=org-enabled&role=viewer', {
        headers: { 'x-org-id': 'org-enabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'Role scope mismatch' })
    expect(costMocks.getCostBoundarySnapshot).not.toHaveBeenCalled()
  })

  it('returns the cost boundary snapshot when both gates are enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'costBoundaryEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const snapshot = {
      scope: { organizationId: 'org-enabled', role: 'admin' },
      query: 'usage',
      projects: [],
      selectedProject: null,
      summary: {
        projectCount: 0,
        executionCount: 0,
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
      usageEvents: [],
      budgetDecisions: [],
      costAttributions: [],
      lineage: [],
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

    costMocks.getCostBoundarySnapshot.mockResolvedValue(snapshot)

    const response = await GET(
      new Request('http://localhost/api/v9/cost?orgId=org-enabled&q=usage', {
        headers: { 'x-org-id': 'org-enabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(200)
    const body = (await response.json()) as { summary: { usageEventCount: number }; query: string }
    expect(body.summary.usageEventCount).toBe(1)
    expect(body.query).toBe('usage')
    expect(costMocks.getCostBoundarySnapshot).toHaveBeenCalled()
  })

  it('returns 500 when the snapshot load fails', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'costBoundaryEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    costMocks.getCostBoundarySnapshot.mockRejectedValueOnce(new Error('boom'))

    const response = await GET(
      new Request('http://localhost/api/v9/cost?orgId=org-enabled&q=usage', {
        headers: { 'x-org-id': 'org-enabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'Cost boundary projection failed' })
  })

  it('returns a usage event detail when the detail route matches', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'costBoundaryEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const detailSnapshot = {
      scope: { organizationId: 'org-enabled', role: 'admin' },
      query: '',
      projects: [],
      selectedProject: null,
      summary: {
        projectCount: 0,
        executionCount: 0,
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
          callerOrganizationId: 'org-enabled',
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
      budgetDecisions: [],
      costAttributions: [],
      lineage: [],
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

    costMocks.getCostBoundarySnapshot.mockResolvedValue(detailSnapshot)

    const response = await getUsageDetail(
      new Request('http://localhost/api/v9/cost/usage/usage:execution-1?orgId=org-enabled', {
        headers: { 'x-org-id': 'org-enabled', 'x-org-role': 'admin' },
      }),
      { params: Promise.resolve({ id: 'usage:execution-1' }) },
    )

    expect(response.status).toBe(200)
    const body = (await response.json()) as { usageEvent: { id: string } }
    expect(body.usageEvent.id).toBe('usage:execution-1')
  })
})
