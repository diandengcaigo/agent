import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeReadiness: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreRuntimeResumeReadinessSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-readiness', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime resume readiness', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeReadiness.mockResolvedValue(readinessResult())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-readiness?projectId=prj_1&approvalId=papr_1'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeReadiness).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_1',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestoreRuntimeResumeReadinessSchema.parse(body.readiness).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-readiness'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeReadiness).not.toHaveBeenCalled()
  })
})

function readinessResult() {
  return {
    id: 'crcrr_prdv_restore_applied',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    postAdapterVerificationId: 'crcpv_prdv_restore_applied',
    postAdapterVerificationStatus: 'ready',
    postAdapterVerificationIssueCount: 0,
    checkpointRestoreDecisionId: 'prdv_restore_applied',
    restoreVerificationId: 'crrpv_prdv_restore',
    restoreRecoveryDecisionId: 'prdv_restore',
    sourceRecoveryDecisionId: 'prdv_resume',
    resumeApprovalId: 'papr_1',
    resumeApprovalStatus: 'EXECUTED',
    checkpointId: 'pchk_1',
    auditEventId: 'pevt_restore_applied',
    outboxId: 'pobx_restore_applied',
    idempotencyKey: 'checkpoint_restore_adapter:prj_1:pchk_1:prdv_restore:papr_1',
    restoredProjection: {
      projectStatus: 'DRAFT',
      projectVersion: 1,
      latestEventOrdinal: 5,
      taskCounts: { READY: 1 },
      pendingApprovalIds: [],
      failedTaskIds: [],
      expiredLeaseTaskIds: [],
    },
    activeTaskLeaseIds: [],
    activeWorkerLeaseIds: [],
    checks: [
      { id: 'post-adapter-verification-ready', status: 'pass', detail: 'Verification ready.', evidenceId: 'crcpv_prdv_restore_applied' },
      { id: 'restored-projection-version-present', status: 'pass', detail: 'Version present.', evidenceId: 'prdv_restore_applied' },
      { id: 'restored-projection-cursor-present', status: 'pass', detail: 'Cursor present.', evidenceId: 'prdv_restore_applied' },
      { id: 'resume-approval-executed', status: 'pass', detail: 'Approval executed.', evidenceId: 'papr_1' },
      { id: 'no-active-task-leases', status: 'pass', detail: 'No task leases.', evidenceId: null },
      { id: 'no-active-worker-leases', status: 'pass', detail: 'No worker leases.', evidenceId: null },
      { id: 'runner-dispatch-still-forbidden', status: 'pass', detail: 'Runner forbidden.', evidenceId: 'pevt_restore_applied' },
      { id: 'langgraph-still-forbidden', status: 'pass', detail: 'LangGraph forbidden.', evidenceId: 'pevt_restore_applied' },
    ],
    readinessSteps: [
      'verify_post_adapter_evidence',
      'confirm_restored_projection_cursor',
      'confirm_resume_approval_executed',
      'confirm_runner_idle',
      'confirm_runtime_still_gated',
      'emit_runtime_resume_readiness',
    ],
    forbiddenRuntimeActions: ['agentrunner_dispatch', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_resume_readiness_only_no_runner_dispatch',
    evidence: [{ kind: 'handoff', id: 'pevt_restore_applied', label: 'checkpoint.resume.checkpoint_restore.applied' }],
    generatedAt: 1,
  }
}
