import { afterEach, describe, expect, it, vi } from 'vitest'

import { resetV8FeatureFlags } from '@/config/v8-features'
import { resetV9FeatureFlags } from '@/config/v9-features'

const service = vi.hoisted(() => ({
  getFederatedExecutionRecord: vi.fn(),
}))

vi.mock('@/server/v9/federated-execution', () => ({
  resolveFederatedExecutionGateState: (v8Flags: { federationEnabled?: boolean }, v9Flags: { federatedExecutionEnabled?: boolean }) => ({
    v8FederationEnabled: Boolean(v8Flags.federationEnabled),
    v9FederatedExecutionEnabled: Boolean(v9Flags.federatedExecutionEnabled),
  }),
  getFederatedExecutionRecord: service.getFederatedExecutionRecord,
}))

import { GET } from './route'

describe('/api/v9/executions/:id route', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_V9_FEATURES
    delete process.env.AGENTHUB_V9_GATE_OVERRIDES
    resetV8FeatureFlags()
    resetV9FeatureFlags()
    vi.clearAllMocks()
  })

  it('returns 404 when the execution does not exist', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'federatedExecutionEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    service.getFederatedExecutionRecord.mockResolvedValue(null)

    const response = await GET(
      new Request('http://localhost/api/v9/executions/exec-1?orgId=org-1', {
        headers: { 'x-org-id': 'org-1', 'x-org-role': 'admin' },
      }),
      { params: Promise.resolve({ id: 'exec-1' }) },
    )

    expect(response.status).toBe(404)
  })

  it('returns the execution record when found', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'federatedExecutionEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    service.getFederatedExecutionRecord.mockResolvedValue({ id: 'exec-1', taskTitle: 'Run analysis' })

    const response = await GET(
      new Request('http://localhost/api/v9/executions/exec-1?orgId=org-1', {
        headers: { 'x-org-id': 'org-1', 'x-org-role': 'admin' },
      }),
      { params: Promise.resolve({ id: 'exec-1' }) },
    )

    expect(response.status).toBe(200)
    expect((await response.json()).execution).toEqual({ id: 'exec-1', taskTitle: 'Run analysis' })
  })
})
