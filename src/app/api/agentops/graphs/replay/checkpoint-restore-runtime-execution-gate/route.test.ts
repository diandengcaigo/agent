import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionGate: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreRuntimeResumeExecutionGateSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-execution-gate', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime resume execution gate', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionGate.mockResolvedValue(executionGateResult())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-execution-gate?projectId=prj_1&approvalId=papr_1'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionGate).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_1',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestoreRuntimeResumeExecutionGateSchema.parse(body.executionGate).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-execution-gate'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionGate).not.toHaveBeenCalled()
  })
})

function executionGateResult() {
  return {
    id: 'crcreg_prdv_restore_applied',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    postMutationVerificationStatus: 'ready',
    postMutationVerificationIssueCount: 0,
    runtimeDryRunId: 'crcrd_prdv_restore_applied',
    runtimeExecutionPlanId: 'crcrep_prdv_restore_applied',
    checkpointRestoreDecisionId: 'prdv_restore_applied',
    resumeApprovalId: 'papr_1',
    checkpointId: 'pchk_1',
    idempotencyKey: 'checkpoint_restore_runtime_resume:prj_1:pchk_1:prdv_restore_applied:papr_1',
    auditEventId: 'pevt_runtime_planned',
    outboxId: 'pobx_runtime_planned',
    checks: [
      { id: 'post-mutation-verification-ready', status: 'pass', detail: 'Verification ready.', evidenceId: 'pevt_runtime_planned' },
      { id: 'planned-audit-event-present', status: 'pass', detail: 'Audit exists.', evidenceId: 'pevt_runtime_planned' },
      { id: 'planned-outbox-present', status: 'pass', detail: 'Outbox exists.', evidenceId: 'pobx_runtime_planned' },
      { id: 'payload-complete', status: 'pass', detail: 'Payload complete.', evidenceId: 'pevt_runtime_planned' },
      { id: 'runner-dispatch-still-forbidden', status: 'pass', detail: 'Runner forbidden.', evidenceId: 'pevt_runtime_planned' },
      { id: 'queue-task-lease-still-forbidden', status: 'pass', detail: 'Queue/task/lease forbidden.', evidenceId: 'pevt_runtime_planned' },
      { id: 'langgraph-still-forbidden', status: 'pass', detail: 'LangGraph forbidden.', evidenceId: 'pevt_runtime_planned' },
      { id: 'manual-runtime-resume-required', status: 'pass', detail: 'Manual gate only.', evidenceId: 'pevt_runtime_planned' },
    ],
    allowedRuntimeAction: 'manual_runtime_resume_gate_ready',
    forbiddenRuntimeActions: ['agentrunner_dispatch', 'queue_mutation', 'task_mutation', 'lease_release', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_resume_execution_gate_only_no_runner_dispatch',
    evidence: [{ kind: 'handoff', id: 'pevt_runtime_planned', label: 'checkpoint.restore.runtime_resume.planned' }],
    generatedAt: 1,
  }
}
