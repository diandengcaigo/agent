import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { POST } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-dispatch-executions', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('executes checkpoint restore runtime runner dispatch execution adapter', async () => {
    service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter.mockResolvedValue(executionAdapter('executed'))

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      approvalId: 'papr_resume',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_resume.runner_execution_started:checkpoint.restore.runtime_resume.runner_dispatch_requested:prj_1:pchk_1:prd_1:crcrep_prd_1:papr_resume:conv_1:agent_1:msg_1',
      executedBy: 'operator',
      confirmRunnerExecution: true,
      reason: 'Start controlled runner execution.',
    }))

    expect(response.status).toBe(201)
    expect(service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_resume',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_resume.runner_execution_started:checkpoint.restore.runtime_resume.runner_dispatch_requested:prj_1:pchk_1:prd_1:crcrep_prd_1:papr_resume:conv_1:agent_1:msg_1',
      executedBy: 'operator',
      confirmRunnerExecution: true,
      reason: 'Start controlled runner execution.',
    })
    await expect(response.json()).resolves.toMatchObject({
      status: 'executed',
      runId: 'run_1',
      auditEventId: 'pevt_runner_execution',
    })
  })

  it('requires the runner execution kill switch', async () => {
    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_resume.runner_execution_started:checkpoint.restore.runtime_resume.runner_dispatch_requested:prj_1:pchk_1:prd_1:crcrep_prd_1:papr_resume:conv_1:agent_1:msg_1',
      executedBy: 'operator',
    }))

    expect(response.status).toBe(400)
    expect(service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter).not.toHaveBeenCalled()
  })

  it('returns already applied runner execution adapter result', async () => {
    service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter.mockResolvedValue(executionAdapter('already_applied'))

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_resume.runner_execution_started:checkpoint.restore.runtime_resume.runner_dispatch_requested:prj_1:pchk_1:prd_1:crcrep_prd_1:papr_resume:conv_1:agent_1:msg_1',
      executedBy: 'operator',
      confirmRunnerExecution: true,
    }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ status: 'already_applied' })
  })

  it('maps non-executable runner execution to 400', async () => {
    service.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerDispatchExecutionAdapter.mockRejectedValue(
      new service.GraphRuntimeGateServiceError(
        'Checkpoint restore runtime runner dispatch request evidence is required before execution.',
        'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_EXECUTION_NOT_EXECUTABLE',
      ),
    )

    const response = await POST(jsonRequest({
      projectId: 'prj_1',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_resume.runner_execution_started:checkpoint.restore.runtime_resume.runner_dispatch_requested:prj_1:pchk_1:prd_1:crcrep_prd_1:papr_resume:conv_1:agent_1:msg_1',
      executedBy: 'operator',
      confirmRunnerExecution: true,
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({ code: 'GRAPH_RUNTIME_RUNTIME_RESUME_RUNNER_DISPATCH_EXECUTION_NOT_EXECUTABLE' })
  })
})

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-dispatch-executions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function executionAdapter(status: 'executed' | 'already_applied') {
  return {
    id: 'crcrrdea_pevt_runner_execution',
    projectId: 'prj_1',
    status,
    runnerDispatchRequestAuditEventId: 'pevt_runner_dispatch',
    runnerDispatchRequestOutboxId: 'pobx_runner_dispatch',
    runnerDispatchExecutionIdempotencyKey: 'checkpoint.restore.runtime_resume.runner_execution_started:checkpoint.restore.runtime_resume.runner_dispatch_requested:prj_1:pchk_1:prd_1:crcrep_prd_1:papr_resume:conv_1:agent_1:msg_1',
    runnerDispatchRequestIdempotencyKey: 'checkpoint.restore.runtime_resume.runner_dispatch_requested:prj_1:pchk_1:prd_1:crcrep_prd_1:papr_resume:conv_1:agent_1:msg_1',
    checkpointRestoreDecisionId: 'prd_1',
    runtimeExecutionPlanId: 'crcrep_prd_1',
    resumeApprovalId: 'papr_resume',
    checkpointId: 'pchk_1',
    conversationId: 'conv_1',
    workspaceId: 'wsp_1',
    triggerMessageId: 'msg_1',
    agentId: 'agent_1',
    runId: 'run_1',
    runnerDispatchExecutionMode: 'call_agentrunner_run',
    candidateRunArgs: {
      agentId: 'agent_1',
      conversationId: 'conv_1',
      triggerMessageId: 'msg_1',
      overridePrompt: 'Resume checkpoint restore runtime execution from verified dispatch intent.',
    },
    auditEventId: 'pevt_runner_execution',
    outboxId: status === 'executed' ? 'pobx_runner_execution' : null,
    executedWrites: status === 'executed' ? 2 : 0,
    writeOrder: [
      'verify_runner_dispatch_request_evidence',
      'verify_runner_execution_kill_switch',
      'verify_runner_execution_idempotency',
      'call_agentrunner_run',
      'append_runner_execution_started_event',
      'enqueue_runner_execution_started_evidence',
      'verify_runner_execution_adapter_result',
    ],
    killSwitchConfirmed: true,
    forbiddenRuntimeActions: ['bullmq_agent_run_enqueue', 'native_dispatch_queue_enqueue'],
    executionPolicy: 'checkpoint_restore_runtime_resume_runner_dispatch_execution_adapter_agentrunner_run_only',
    evidence: [{ kind: 'run', id: 'run_1', label: 'AgentRunner run' }],
    executedAt: 3,
  }
}
