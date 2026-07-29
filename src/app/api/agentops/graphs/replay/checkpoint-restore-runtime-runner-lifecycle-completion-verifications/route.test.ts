import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerification: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerificationSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-completion-verifications', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime runner lifecycle completion verification', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerification.mockResolvedValue(lifecycleCompletionVerification())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-completion-verifications?projectId=prj_1&approvalId=papr_1'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_1',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerificationSchema.parse(body.verification).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-completion-verifications'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerification).not.toHaveBeenCalled()
  })
})

function lifecycleCompletionVerification() {
  return {
    id: 'crcrrlcv_prd_1',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    postExecutionVerificationId: 'crcrrpev_prd_1',
    postExecutionVerificationStatus: 'ready',
    runnerExecutionAuditEventId: 'pevt_runner_execution',
    runnerExecutionOutboxId: 'pobx_runner_execution',
    runId: 'run_1',
    agentRunStatus: 'complete',
    runFinishedAt: 2,
    lifecycleOutcome: 'complete',
    recoveryRequired: false,
    outputMessageCount: 1,
    outputArtifactCount: 0,
    graphProjectionStatus: 'ready',
    checks: [
      { id: 'post-execution-verification-ready', status: 'pass', detail: 'Post execution ready.', evidenceId: 'crcrrpev_prd_1' },
      { id: 'agent-run-row-present', status: 'pass', detail: 'Run row exists.', evidenceId: 'run_1' },
      { id: 'agent-run-terminal', status: 'pass', detail: 'Run terminal.', evidenceId: 'run_1' },
      { id: 'agent-run-finished-at-present', status: 'pass', detail: 'Run finished.', evidenceId: 'run_1' },
      { id: 'run-output-evidence-present', status: 'pass', detail: 'Output evidence present.', evidenceId: 'msg_1' },
      { id: 'artifact-message-linkage-readable', status: 'pass', detail: 'Artifact linkage readable.', evidenceId: null },
      { id: 'failure-recovery-entry-available', status: 'pass', detail: 'No recovery required.', evidenceId: 'run_1' },
      { id: 'no-runner-retry-during-verify', status: 'pass', detail: 'No runner retry.', evidenceId: 'pevt_runner_execution' },
      { id: 'no-queue-lease-mutation-during-verify', status: 'pass', detail: 'No queue or lease mutation.', evidenceId: 'pevt_runner_execution' },
      { id: 'no-langgraph-execution-during-verify', status: 'pass', detail: 'No LangGraph execution.', evidenceId: 'pevt_runner_execution' },
    ],
    forbiddenRuntimeActions: ['bullmq_agent_run_enqueue', 'native_dispatch_queue_enqueue', 'task_lease_mutation', 'worker_lease_mutation', 'langgraph_adapter', 'agentrunner_retry'],
    executionPolicy: 'checkpoint_restore_runtime_resume_runner_lifecycle_completion_verify_only_no_mutation',
    evidence: [{ kind: 'run', id: 'run_1', label: 'Agent run' }],
    generatedAt: 3,
  }
}
