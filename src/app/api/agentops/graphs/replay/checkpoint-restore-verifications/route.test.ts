import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestorePostAdapterVerification: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestorePostAdapterVerificationSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-verifications', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore post-adapter verification', async () => {
    service.getCheckpointResumeCheckpointRestorePostAdapterVerification.mockResolvedValue(verificationResult())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-verifications?projectId=prj_1&approvalId=papr_1'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestorePostAdapterVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_1',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestorePostAdapterVerificationSchema.parse(body.verification).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-verifications'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestorePostAdapterVerification).not.toHaveBeenCalled()
  })
})

function verificationResult() {
  return {
    id: 'crcpv_prdv_restore_applied',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    checkpointRestoreDecisionId: 'prdv_restore_applied',
    restoreVerificationId: 'crrpv_prdv_restore',
    restoreRecoveryDecisionId: 'prdv_restore',
    sourceRecoveryDecisionId: 'prdv_resume',
    resumeApprovalId: 'papr_1',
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
    checks: [
      { id: 'checkpoint-restore-decision-present', status: 'pass', detail: 'Decision exists.', evidenceId: 'prdv_restore_applied' },
      { id: 'checkpoint-restore-audit-event-present', status: 'pass', detail: 'Audit exists.', evidenceId: 'pevt_restore_applied' },
      { id: 'checkpoint-restore-outbox-present', status: 'pass', detail: 'Outbox exists.', evidenceId: 'pobx_restore_applied' },
      { id: 'restored-projection-present', status: 'pass', detail: 'Projection exists.', evidenceId: 'prdv_restore_applied' },
      { id: 'restored-projection-consistent', status: 'pass', detail: 'Projection matches.', evidenceId: 'pevt_restore_applied' },
      { id: 'runner-dispatch-still-forbidden', status: 'pass', detail: 'Runner forbidden.', evidenceId: null },
      { id: 'queue-task-lease-still-forbidden', status: 'pass', detail: 'Queue/task/lease forbidden.', evidenceId: null },
      { id: 'langgraph-still-forbidden', status: 'pass', detail: 'LangGraph forbidden.', evidenceId: null },
    ],
    forbiddenRuntimeActions: ['agentrunner_dispatch', 'queue_mutation', 'task_mutation', 'lease_release', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_post_adapter_verify_only_no_runner_dispatch',
    evidence: [{ kind: 'handoff', id: 'pevt_restore_applied', label: 'checkpoint.resume.checkpoint_restore.applied' }],
    generatedAt: 1,
  }
}
