import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlanSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-plans', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime runner lifecycle recovery retry outcome plan', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan.mockResolvedValue(outcomePlan())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-plans?projectId=prj_1&recoveryApprovalId=papr_recovery'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlanSchema.parse(body.plan).planKind).toBe('archive_retry_success')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-plans'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan).not.toHaveBeenCalled()
  })
})

function outcomePlan() {
  return {
    id: 'crcrrlrrop_run_retry',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    retryLifecycleCompletionVerificationId: 'crcrrlrrlcv_run_retry',
    retryLifecycleCompletionVerificationStatus: 'ready',
    retryExecutionAuditEventId: 'pevt_retry_execution',
    retryExecutionOutboxId: 'pout_retry_execution',
    retryRunId: 'run_retry',
    agentRunStatus: 'complete',
    lifecycleOutcome: 'complete',
    recoveryRequired: false,
    outputMessageCount: 1,
    outputArtifactCount: 0,
    planKind: 'archive_retry_success',
    recommendedAction: 'archive_retry_success_evidence',
    archivePlanSteps: [
      'preserve_retry_run_output_evidence',
      'link_retry_messages_and_artifacts',
      'mark_retry_recovery_path_complete',
      'keep_retry_replay_audit_readable',
    ],
    recoveryPlanSteps: [],
    checks: [
      { id: 'retry-lifecycle-completion-verification-ready', status: 'pass', detail: 'Lifecycle ready.', evidenceId: 'crcrrlrrlcv_run_retry' },
      { id: 'retry-terminal-outcome-present', status: 'pass', detail: 'Complete.', evidenceId: 'run_retry' },
      { id: 'retry-success-archive-plan-present', status: 'pass', detail: 'Archive plan present.', evidenceId: 'run_retry' },
      { id: 'retry-failure-recovery-plan-present', status: 'pass', detail: 'No recovery plan required.', evidenceId: 'run_retry' },
      { id: 'human-approval-required-for-additional-retry', status: 'pass', detail: 'No additional retry.', evidenceId: 'run_retry' },
      { id: 'no-runner-retry-during-plan', status: 'pass', detail: 'No runner retry.', evidenceId: 'pevt_retry_execution' },
      { id: 'no-queue-lease-mutation-during-plan', status: 'pass', detail: 'No queue lease mutation.', evidenceId: 'pevt_retry_execution' },
      { id: 'no-langgraph-execution-during-plan', status: 'pass', detail: 'No LangGraph.', evidenceId: 'pevt_retry_execution' },
    ],
    forbiddenRuntimeActions: ['runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation', 'langgraph_adapter', 'additional_agentrunner_retry'],
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_plan_only_no_mutation',
    evidence: [{ kind: 'run', id: 'run_retry', label: 'AgentRunner retry run' }],
    generatedAt: 3,
  }
}
