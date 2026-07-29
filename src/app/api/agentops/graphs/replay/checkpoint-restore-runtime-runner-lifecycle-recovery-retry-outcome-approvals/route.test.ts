import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApproval: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalRecordSchema } from '@/shared/roadmap-domain-contracts'

import { POST } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-approvals', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('requests retry outcome approval', async () => {
    service.requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApproval.mockResolvedValue({
      approval: retryOutcomeApproval(),
      created: true,
    })

    const response = await POST(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-approvals', {
      method: 'POST',
      body: JSON.stringify({
        projectId: 'prj_1',
        recoveryApprovalId: 'papr_recovery',
        requestedBy: 'operator',
        reason: 'Retry failed; request manual recovery review.',
      }),
    }))

    expect(response.status).toBe(201)
    expect(service.requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApproval).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
      requestedBy: 'operator',
      reason: 'Retry failed; request manual recovery review.',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalRecordSchema.parse(body.approval).approvalStatus).toBe('REQUESTED')
    expect(body.created).toBe(true)
  })

  it('requires projectId', async () => {
    const response = await POST(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-approvals', {
      method: 'POST',
      body: JSON.stringify({ requestedBy: 'operator' }),
    }))

    expect(response.status).toBe(400)
    expect(service.requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApproval).not.toHaveBeenCalled()
  })
})

function retryOutcomeApproval() {
  return {
    id: 'crcrrlrroa_papr_retry_outcome',
    projectId: 'prj_1',
    approvalId: 'papr_retry_outcome',
    approvalStatus: 'REQUESTED',
    approvalVersion: 1,
    retryOutcomePlanId: 'crcrrlrrop_run_retry',
    retryOutcomePlanStatus: 'ready',
    retryOutcomePlanKind: 'manual_retry_recovery',
    recommendedAction: 'open_manual_retry_recovery_review',
    retryLifecycleCompletionVerificationId: 'crcrrlrrlcv_run_retry',
    retryRunId: 'run_retry',
    recoveryRequired: true,
    requestedBy: 'operator',
    reason: 'Retry failed; request manual recovery review.',
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_approval_only_no_retry',
    forbiddenRuntimeActions: ['additional_agentrunner_retry', 'runner_recovery_auto_retry', 'runner_recovery_auto_requeue', 'langgraph_adapter'],
    requestedAt: 3,
  }
}
