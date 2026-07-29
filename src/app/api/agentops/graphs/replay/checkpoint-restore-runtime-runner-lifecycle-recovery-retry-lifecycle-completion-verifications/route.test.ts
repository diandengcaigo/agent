import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerificationSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-lifecycle-completion-verifications', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime runner lifecycle recovery retry lifecycle completion verification', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification.mockResolvedValue(lifecycleCompletionVerification())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-lifecycle-completion-verifications?projectId=prj_1&recoveryApprovalId=papr_recovery'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerificationSchema.parse(body.verification).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-lifecycle-completion-verifications'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification).not.toHaveBeenCalled()
  })
})

function lifecycleCompletionVerification() {
  return {
    id: 'crcrrlrrlcv_run_retry',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    retryPostExecutionVerificationId: 'crcrrlrrpev_pevt_retry_execution',
    retryPostExecutionVerificationStatus: 'ready',
    retryExecutionAuditEventId: 'pevt_retry_execution',
    retryExecutionOutboxId: 'pout_retry_execution',
    retryRunId: 'run_retry',
    agentRunStatus: 'complete',
    runFinishedAt: 2,
    lifecycleOutcome: 'complete',
    recoveryRequired: false,
    outputMessageCount: 1,
    outputArtifactCount: 0,
    graphProjectionStatus: 'ready',
    checks: [
      { id: 'retry-post-execution-verification-ready', status: 'pass', detail: 'Post verify ready.', evidenceId: 'crcrrlrrpev_pevt_retry_execution' },
      { id: 'retry-agent-run-row-present', status: 'pass', detail: 'Run exists.', evidenceId: 'run_retry' },
      { id: 'retry-agent-run-terminal', status: 'pass', detail: 'Run complete.', evidenceId: 'run_retry' },
      { id: 'retry-agent-run-finished-at-present', status: 'pass', detail: 'finishedAt present.', evidenceId: 'run_retry' },
      { id: 'retry-run-output-evidence-present', status: 'pass', detail: 'Output exists.', evidenceId: 'msg_retry' },
      { id: 'retry-artifact-message-linkage-readable', status: 'pass', detail: 'Artifacts scanned.', evidenceId: null },
      { id: 'retry-failure-recovery-entry-available', status: 'pass', detail: 'No recovery required.', evidenceId: 'run_retry' },
      { id: 'no-runner-retry-during-verify', status: 'pass', detail: 'No retry.', evidenceId: 'pevt_retry_execution' },
      { id: 'no-queue-lease-mutation-during-verify', status: 'pass', detail: 'No queue lease mutation.', evidenceId: 'pevt_retry_execution' },
      { id: 'no-langgraph-execution-during-verify', status: 'pass', detail: 'No LangGraph.', evidenceId: 'pevt_retry_execution' },
    ],
    forbiddenRuntimeActions: ['runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation', 'langgraph_adapter', 'agentrunner_retry', 'runner_recovery_auto_retry'],
    executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_lifecycle_completion_verify_only_no_mutation',
    evidence: [{ kind: 'run', id: 'run_retry', label: 'AgentRunner retry run' }],
    generatedAt: 3,
  }
}
