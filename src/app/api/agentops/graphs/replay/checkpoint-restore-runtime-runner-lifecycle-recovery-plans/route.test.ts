import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlanSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-plans', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime runner lifecycle recovery plan', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan.mockResolvedValue(recoveryPlan())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-plans?projectId=prj_1&approvalId=papr_1'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_1',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlanSchema.parse(body.plan).planKind).toBe('manual_recovery')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-plans'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan).not.toHaveBeenCalled()
  })
})

function recoveryPlan() {
  return {
    id: 'crcrrlrp_run_1',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    lifecycleCompletionVerificationId: 'crcrrlcv_prd_1',
    lifecycleCompletionVerificationStatus: 'ready',
    runnerExecutionAuditEventId: 'pevt_runner_execution',
    runnerExecutionOutboxId: 'pobx_runner_execution',
    runId: 'run_1',
    agentRunStatus: 'failed',
    lifecycleOutcome: 'failed',
    recoveryRequired: true,
    outputMessageCount: 0,
    outputArtifactCount: 0,
    planKind: 'manual_recovery',
    recommendedAction: 'open_manual_recovery_review',
    archivePlanSteps: [],
    recoveryPlanSteps: ['review_runner_error_evidence', 'classify_failure_mode', 'inspect_output_and_artifact_evidence', 'prepare_operator_recovery_decision', 'require_human_approval_before_retry', 'no_auto_retry_from_plan'],
    checks: [
      { id: 'lifecycle-completion-verification-ready', status: 'pass', detail: 'Lifecycle ready.', evidenceId: 'crcrrlcv_prd_1' },
      { id: 'terminal-outcome-present', status: 'pass', detail: 'Terminal outcome present.', evidenceId: 'run_1' },
      { id: 'success-archive-plan-present', status: 'pass', detail: 'Archive not required.', evidenceId: 'run_1' },
      { id: 'failure-recovery-plan-present', status: 'pass', detail: 'Recovery plan present.', evidenceId: 'run_1' },
      { id: 'human-approval-required-for-retry', status: 'pass', detail: 'Approval required.', evidenceId: 'run_1' },
      { id: 'no-runner-retry-during-plan', status: 'pass', detail: 'No retry.', evidenceId: 'pevt_runner_execution' },
      { id: 'no-queue-lease-mutation-during-plan', status: 'pass', detail: 'No queue or lease mutation.', evidenceId: 'pevt_runner_execution' },
      { id: 'no-langgraph-execution-during-plan', status: 'pass', detail: 'No LangGraph.', evidenceId: 'pevt_runner_execution' },
    ],
    forbiddenRuntimeActions: ['agentrunner_retry', 'runner_recovery_auto_retry', 'runner_recovery_auto_requeue'],
    executionPolicy: 'checkpoint_restore_runtime_resume_runner_lifecycle_recovery_plan_only_no_mutation',
    evidence: [{ kind: 'run', id: 'run_1', label: 'Agent run' }],
    generatedAt: 1,
  }
}
