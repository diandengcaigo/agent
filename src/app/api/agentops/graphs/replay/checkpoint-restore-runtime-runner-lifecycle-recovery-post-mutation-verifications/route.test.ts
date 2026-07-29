import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-post-mutation-verifications', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime runner lifecycle recovery post-mutation verification', async () => {
    const verification = recoveryPostMutationVerification()
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification.mockResolvedValue(verification)

    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-post-mutation-verifications?projectId=prj_1&recoveryApprovalId=papr_recovery',
    ))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
    await expect(response.json()).resolves.toEqual({ verification })
  })

  it('accepts approvalId as a recovery approval alias', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification.mockResolvedValue(recoveryPostMutationVerification())

    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-post-mutation-verifications?projectId=prj_1&approvalId=papr_recovery',
    ))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('rejects missing projectId', async () => {
    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-post-mutation-verifications',
    ))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'GRAPH_RUNTIME_INVALID_INPUT', message: 'projectId is required' },
    })
  })
})

function recoveryPostMutationVerification() {
  return {
    id: 'crcrrlrpmv_crcrrlrmdr_crcrrlrep_crcrrlrp_run_1',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    recoveryMutationDryRunId: 'crcrrlrmdr_crcrrlrep_crcrrlrp_run_1',
    recoveryMutationDryRunStatus: 'ready',
    recoveryMutationIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_mutation_dry_run:key',
    recoveryExecutionPlanId: 'crcrrlrep_crcrrlrp_run_1',
    recoveryApprovalId: 'papr_recovery',
    recoveryApprovalStatus: 'APPROVED',
    recoveryPlanId: 'crcrrlrp_run_1',
    lifecycleCompletionVerificationId: 'crcrrlcv_run_1',
    runId: 'run_1',
    auditEventId: 'pevt_recovery',
    outboxId: 'pout_recovery',
    graphProjectionStatus: 'executed',
    checks: [],
    forbiddenRuntimeActions: ['agentrunner_retry', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_post_mutation_verify_only_no_retry',
    evidence: [],
    generatedAt: 1,
  }
}
