import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerification: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerificationSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-dispatch-post-execution-verifications', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime runner dispatch post-execution verification', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerification.mockResolvedValue(postExecutionVerification())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-dispatch-post-execution-verifications?projectId=prj_1&approvalId=papr_1'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_1',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerificationSchema.parse(body.verification).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-dispatch-post-execution-verifications'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchPostExecutionVerification).not.toHaveBeenCalled()
  })
})

function postExecutionVerification() {
  return {
    id: 'crcrrpev_prd_1',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    runnerExecutionAuditEventId: 'pevt_runner_execution',
    runnerExecutionOutboxId: 'pobx_runner_execution',
    runnerDispatchRequestAuditEventId: 'pevt_runner_dispatch',
    runnerDispatchRequestOutboxId: 'pobx_runner_dispatch',
    runnerDispatchExecutionIdempotencyKey: 'checkpoint.restore.runtime_resume.runner_execution_started:checkpoint.restore.runtime_resume.runner_dispatch_requested:prj_1:pchk_1:prd_1:crcrep_prd_1:papr_1:conv_1:agent_1:msg_1',
    runnerDispatchRequestIdempotencyKey: 'checkpoint.restore.runtime_resume.runner_dispatch_requested:prj_1:pchk_1:prd_1:crcrep_prd_1:papr_1:conv_1:agent_1:msg_1',
    checkpointRestoreDecisionId: 'prd_1',
    runtimeExecutionPlanId: 'crcrep_prd_1',
    resumeApprovalId: 'papr_1',
    checkpointId: 'pchk_1',
    conversationId: 'conv_1',
    workspaceId: 'wsp_1',
    triggerMessageId: 'msg_1',
    agentId: 'agent_1',
    runId: 'run_1',
    agentRunStatus: 'created',
    graphProjectionStatus: 'executed',
    checks: [
      { id: 'runner-execution-audit-event-present', status: 'pass', detail: 'Audit event exists.', evidenceId: 'pevt_runner_execution' },
      { id: 'runner-execution-audit-event-type-valid', status: 'pass', detail: 'Type valid.', evidenceId: 'pevt_runner_execution' },
      { id: 'runner-execution-outbox-present', status: 'pass', detail: 'Outbox exists.', evidenceId: 'pobx_runner_execution' },
      { id: 'runner-execution-payload-complete', status: 'pass', detail: 'Payload complete.', evidenceId: 'pevt_runner_execution' },
      { id: 'run-id-present', status: 'pass', detail: 'Run id present.', evidenceId: 'run_1' },
      { id: 'agent-run-row-present', status: 'pass', detail: 'Agent run exists.', evidenceId: 'run_1' },
      { id: 'agent-run-lineage-valid', status: 'pass', detail: 'Lineage valid.', evidenceId: 'run_1' },
      { id: 'graph-projection-executed', status: 'pass', detail: 'Projection executed.', evidenceId: 'pevt_runner_execution' },
      { id: 'runner-queue-still-forbidden', status: 'pass', detail: 'Queue forbidden.', evidenceId: 'pevt_runner_execution' },
      { id: 'task-worker-lease-still-forbidden', status: 'pass', detail: 'Lease forbidden.', evidenceId: 'pevt_runner_execution' },
      { id: 'langgraph-still-forbidden', status: 'pass', detail: 'LangGraph forbidden.', evidenceId: 'pevt_runner_execution' },
    ],
    forbiddenRuntimeActions: ['bullmq_agent_run_enqueue', 'native_dispatch_queue_enqueue', 'task_lease_mutation', 'worker_lease_mutation', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_resume_runner_dispatch_post_execution_verify_only_no_mutation',
    evidence: [{ kind: 'run', id: 'run_1', label: 'Agent run' }],
    generatedAt: 1,
  }
}
