import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlanSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-execution-plan', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime resume execution plan', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan.mockResolvedValue(planResult())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-execution-plan?projectId=prj_1&approvalId=papr_1'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_1',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlanSchema.parse(body.plan).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-execution-plan'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeExecutionPlan).not.toHaveBeenCalled()
  })
})

function planResult() {
  return {
    id: 'crcrep_prdv_restore_applied',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    runtimeReadinessId: 'crcrr_prdv_restore_applied',
    runtimeReadinessStatus: 'ready',
    runtimeReadinessIssueCount: 0,
    checkpointRestoreDecisionId: 'prdv_restore_applied',
    restoreVerificationId: 'crrpv_prdv_restore',
    restoreRecoveryDecisionId: 'prdv_restore',
    sourceRecoveryDecisionId: 'prdv_resume',
    resumeApprovalId: 'papr_1',
    resumeApprovalStatus: 'EXECUTED',
    checkpointId: 'pchk_1',
    auditEventId: 'pevt_restore_applied',
    outboxId: 'pobx_restore_applied',
    idempotencyKey: 'checkpoint_restore_runtime_resume:prj_1:pchk_1:prdv_restore_applied:papr_1',
    restoredProjection: {
      projectStatus: 'DRAFT',
      projectVersion: 1,
      latestEventOrdinal: 5,
      taskCounts: { READY: 1 },
      pendingApprovalIds: [],
      failedTaskIds: [],
      expiredLeaseTaskIds: [],
    },
    touchedDomains: [
      { id: 'restored_projection', mode: 'read', detail: 'Projection read.', expectedWrites: 0 },
      { id: 'runner_dispatch', mode: 'unchanged', detail: 'Runner gated.', expectedWrites: 0 },
      { id: 'runner_queue', mode: 'unchanged', detail: 'Queue unchanged.', expectedWrites: 0 },
      { id: 'task_lease', mode: 'unchanged', detail: 'Leases unchanged.', expectedWrites: 0 },
      { id: 'langgraph_adapter', mode: 'unchanged', detail: 'LangGraph gated.', expectedWrites: 0 },
      { id: 'audit_evidence', mode: 'future_write', detail: 'Future audit evidence.', expectedWrites: 1 },
    ],
    writeOrder: [
      'verify_runtime_resume_readiness',
      'capture_runtime_resume_preflight',
      'bind_restored_projection_cursor',
      'prepare_runner_resume_request',
      'append_runtime_resume_audit_evidence',
      'verify_runtime_resume_plan',
    ],
    rollbackPrerequisites: ['Capture preflight snapshot.'],
    humanConfirmationPoints: ['Operator confirms idle leases.'],
    validationChecks: [
      { id: 'runtime-readiness-ready', status: 'pass', detail: 'Readiness ready.', evidenceId: 'crcrr_prdv_restore_applied' },
      { id: 'idempotency-key-derivable', status: 'pass', detail: 'Key derivable.', evidenceId: 'checkpoint_restore_runtime_resume:prj_1:pchk_1:prdv_restore_applied:papr_1' },
      { id: 'restored-projection-available', status: 'pass', detail: 'Projection available.', evidenceId: 'prdv_restore_applied' },
      { id: 'write-order-present', status: 'pass', detail: 'Write order present.', evidenceId: null },
      { id: 'rollback-prerequisites-present', status: 'pass', detail: 'Rollback present.', evidenceId: null },
      { id: 'human-confirmation-present', status: 'pass', detail: 'Human confirmation present.', evidenceId: 'papr_1' },
      { id: 'runner-dispatch-still-gated', status: 'pass', detail: 'Runner gated.', evidenceId: 'pevt_restore_applied' },
      { id: 'langgraph-still-gated', status: 'pass', detail: 'LangGraph gated.', evidenceId: 'pevt_restore_applied' },
    ],
    forbiddenRuntimeActions: ['agentrunner_dispatch', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_resume_execution_plan_only_no_runner_dispatch',
    evidence: [{ kind: 'handoff', id: 'pevt_restore_applied', label: 'checkpoint.resume.checkpoint_restore.applied' }],
    generatedAt: 1,
  }
}
