import { afterEach, describe, expect, it, vi } from 'vitest'

import { resetV8FeatureFlags } from '@/config/v8-features'
import { resetV9FeatureFlags } from '@/config/v9-features'

const service = vi.hoisted(() => ({
  cancelFederatedExecutionInvocation: vi.fn(),
}))

vi.mock('@/server/v9/federated-execution/federated-execution-command-service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/v9/federated-execution/federated-execution-command-service')>()
  return {
    ...actual,
    cancelFederatedExecutionInvocation: service.cancelFederatedExecutionInvocation,
  }
})

import { POST } from './[id]/cancel/route'

describe('/api/v9/executions/:id/cancel', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_V9_FEATURES
    delete process.env.AGENTHUB_V9_GATE_OVERRIDES
    resetV8FeatureFlags()
    resetV9FeatureFlags()
    vi.clearAllMocks()
  })

  it('accepts the cancel request when V9 is enabled by default', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = ''
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    const response = await POST(
      new Request('http://localhost/api/v9/executions/dispatch:dtask_1/cancel?orgId=org-disabled', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-org-id': 'org-disabled', 'x-org-role': 'admin' },
        body: JSON.stringify({ actorId: 'user' }),
      }),
      { params: Promise.resolve({ id: 'dispatch:dtask_1' }) },
    )

    expect(response.status).toBe(200)
  })

  it('cancels a dispatch execution when enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'federatedExecutionEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    service.cancelFederatedExecutionInvocation.mockResolvedValue({
      executionId: 'dispatch:dtask_1',
      dispatchTaskRowId: 'dtask_1',
      parentRunId: 'run_1',
      conversationId: 'conv_1',
      projectId: 'project_1',
      taskId: 'task_1',
      approvalId: 'approval_1',
      approvalStatus: 'EXECUTED',
      taskStatus: 'CANCELLED',
      createdAt: 123,
    })

    const response = await POST(
      new Request('http://localhost/api/v9/executions/dispatch:dtask_1/cancel?orgId=org-enabled', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-org-id': 'org-enabled',
          'x-org-role': 'admin',
        },
        body: JSON.stringify({ actorId: 'user', reason: 'stop' }),
      }),
      { params: Promise.resolve({ id: 'dispatch:dtask_1' }) },
    )

    expect(response.status).toBe(200)
    expect(service.cancelFederatedExecutionInvocation).toHaveBeenCalledWith({
      executionId: 'dispatch:dtask_1',
      reason: 'stop',
      actorId: 'user',
    })
  })
})
