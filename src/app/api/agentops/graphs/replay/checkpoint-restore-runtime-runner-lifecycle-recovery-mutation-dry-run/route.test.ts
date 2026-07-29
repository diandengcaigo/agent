import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-mutation-dry-run', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime runner lifecycle recovery mutation dry-run', async () => {
    const dryRun = recoveryMutationDryRun()
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun.mockResolvedValue(dryRun)

    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-mutation-dry-run?projectId=prj_1&recoveryApprovalId=papr_recovery',
    ))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
    await expect(response.json()).resolves.toEqual({ dryRun })
  })

  it('accepts approvalId as a recovery approval alias', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun.mockResolvedValue(recoveryMutationDryRun())

    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-mutation-dry-run?projectId=prj_1&approvalId=papr_recovery',
    ))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('rejects missing projectId', async () => {
    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-mutation-dry-run',
    ))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'GRAPH_RUNTIME_INVALID_INPUT', message: 'projectId is required' },
    })
  })
})

function recoveryMutationDryRun() {
  return {
    id: 'crcrrlrmdr_crcrrlrep_crcrrlrp_run_1',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    recoveryExecutionPlanId: 'crcrrlrep_crcrrlrp_run_1',
    recoveryExecutionPlanStatus: 'ready',
    recoveryApprovalId: 'papr_recovery',
    recoveryApprovalStatus: 'APPROVED',
    recoveryPlanId: 'crcrrlrp_run_1',
    lifecycleCompletionVerificationId: 'crcrrlcv_run_1',
    runId: 'run_1',
    recoveryMutationIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_mutation_dry_run:key',
    duplicateRecoveryMutationEventId: null,
    expectedEffects: [
      { target: 'project_events', effect: 'append_manual_recovery_requested_event', mode: 'future_mutation_only' },
      { target: 'agent_runs', effect: 'no_retry', mode: 'forbidden' },
    ],
    simulatedWriteOrder: ['verify_recovery_execution_plan_ready', 'verify_recovery_mutation_idempotency'],
    checks: [],
    forbiddenRuntimeActions: ['agentrunner_retry'],
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_mutation_dry_run_only_no_retry',
    evidence: [],
    generatedAt: 1,
  }
}
