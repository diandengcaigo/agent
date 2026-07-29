import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { POST } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-approvals', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('requests checkpoint restore runtime runner lifecycle recovery approval', async () => {
    service.requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval.mockResolvedValue({
      approval: recoveryApproval(),
      created: true,
    })

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      approvalId: 'papr_resume',
      requestedBy: 'operator',
      reason: 'Authorize manual recovery review.',
    }))

    expect(response.status).toBe(201)
    expect(service.requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_resume',
      requestedBy: 'operator',
      reason: 'Authorize manual recovery review.',
    })
    await expect(response.json()).resolves.toMatchObject({
      approval: { approvalId: 'papr_recovery', recoveryPlanId: 'crcrrlrp_run_1' },
      created: true,
    })
  })

  it('returns existing checkpoint restore runtime runner lifecycle recovery approval', async () => {
    service.requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval.mockResolvedValue({
      approval: recoveryApproval(),
      created: false,
    })

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      requestedBy: 'operator',
    }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ created: false })
  })

  it('maps blocked recovery plan to 400', async () => {
    service.requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval.mockRejectedValue(
      new service.GraphRuntimeGateServiceError(
        'Checkpoint restore runtime runner lifecycle recovery approval requires a ready manual recovery plan.',
        'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_PLAN_BLOCKED',
      ),
    )

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      requestedBy: 'operator',
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({ code: 'GRAPH_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_PLAN_BLOCKED' })
  })
})

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-approvals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function recoveryApproval() {
  return {
    id: 'crcrrlra_papr_recovery',
    projectId: 'prj_1',
    approvalId: 'papr_recovery',
    approvalStatus: 'REQUESTED',
    approvalVersion: 1,
    recoveryPlanId: 'crcrrlrp_run_1',
    recoveryPlanStatus: 'ready',
    recoveryPlanKind: 'manual_recovery',
    lifecycleCompletionVerificationId: 'crcrrlcv_run_1',
    runId: 'run_1',
    recoveryRequired: true,
    requestedBy: 'operator',
    reason: 'Authorize manual recovery review.',
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_approval_only_no_retry',
    forbiddenRuntimeActions: ['agentrunner_retry', 'runner_recovery_auto_retry'],
    requestedAt: 3,
  }
}
