import { afterEach, describe, expect, it, vi } from 'vitest'

import { resetV8FeatureFlags } from '@/config/v8-features'
import { resetV9FeatureFlags } from '@/config/v9-features'

const service = vi.hoisted(() => ({
  getFederatedExecutionSnapshot: vi.fn(),
}))

vi.mock('@/server/v9/federated-execution', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/v9/federated-execution')>()
  return {
    ...actual,
    getFederatedExecutionSnapshot: service.getFederatedExecutionSnapshot,
  }
})

import { GET } from './route'

describe('/api/v9/executions route', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_V9_FEATURES
    delete process.env.AGENTHUB_V9_GATE_OVERRIDES
    resetV8FeatureFlags()
    resetV9FeatureFlags()
    vi.clearAllMocks()
  })

  it('returns 404 until both gates are enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = ''
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const response = await GET(
      new Request('http://localhost/api/v9/executions?orgId=org-disabled&q=dispatch', {
        headers: { 'x-org-id': 'org-disabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(404)
    expect(service.getFederatedExecutionSnapshot).not.toHaveBeenCalled()
  })

  it('returns the execution snapshot when both gates are enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'federatedExecutionEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    service.getFederatedExecutionSnapshot.mockResolvedValue({
      scope: { organizationId: 'org-enabled', role: 'admin' },
      query: 'dispatch',
      summary: {
        executions: 1,
        approvedExecutions: 1,
        blockedExecutions: 0,
        approvals: 1,
        artifacts: 1,
        evidence: 1,
        partners: 1,
      },
      partners: [],
      executions: [],
      approvals: [],
      artifacts: [],
      evidence: [],
      selectedExecution: null,
      selectedApproval: null,
      selectedArtifact: null,
      selectedEvidence: null,
      references: {
        partnerSources: [],
        runtimeSources: [],
        artifactSources: [],
        evidenceSources: [],
      },
    })

    const response = await GET(
      new Request('http://localhost/api/v9/executions?orgId=org-enabled&q=dispatch', {
        headers: { 'x-org-id': 'org-enabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(200)
    const body = (await response.json()) as { summary: { executions: number }; query: string }
    expect(body.summary.executions).toBe(1)
    expect(body.query).toBe('dispatch')
    expect(service.getFederatedExecutionSnapshot).toHaveBeenCalled()
  })
})
