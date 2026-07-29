import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-execution-plan', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime runner lifecycle recovery execution plan', async () => {
    const plan = recoveryExecutionPlan()
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan.mockResolvedValue(plan)

    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-execution-plan?projectId=prj_1&recoveryApprovalId=papr_recovery',
    ))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
    await expect(response.json()).resolves.toEqual({ plan })
  })

  it('accepts approvalId as a recovery approval alias', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan.mockResolvedValue(recoveryExecutionPlan())

    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-execution-plan?projectId=prj_1&approvalId=papr_recovery',
    ))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('rejects missing projectId', async () => {
    const response = await GET(new Request(
      'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-execution-plan',
    ))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'GRAPH_RUNTIME_INVALID_INPUT', message: 'projectId is required' },
    })
  })
})

function recoveryExecutionPlan() {
  return {
    id: 'crcrrlrep_crcrrlrp_run_1',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    recoveryApprovalId: 'papr_recovery',
    recoveryApprovalStatus: 'APPROVED',
    recoveryApprovalVersion: 2,
    recoveryPlanId: 'crcrrlrp_run_1',
    recoveryPlanStatus: 'ready',
    recoveryPlanKind: 'manual_recovery',
    lifecycleCompletionVerificationId: 'crcrrlcv_run_1',
    runId: 'run_1',
    recoveryRequired: true,
    recoveryExecutionIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_execution_plan:crcrrlrp_run_1:papr_recovery',
    targetAction: 'manual_runner_lifecycle_recovery',
    plannedRecoverySteps: ['review_runner_error_evidence', 'require_separate_mutation_gate'],
    writeOrder: ['verify_recovery_approval_approved', 'require_separate_recovery_mutation_gate'],
    checks: [],
    allowedRuntimeActions: ['prepare_recovery_execution_plan'],
    forbiddenRuntimeActions: ['agentrunner_retry'],
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_execution_plan_only_no_retry',
    evidence: [],
    generatedAt: 1,
  }
}
