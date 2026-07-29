import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  executeCheckpointResumeCheckpointRestore: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreResultSchema } from '@/shared/roadmap-domain-contracts'

import { POST } from './route'

describe('/api/agentops/graphs/replay/resume-checkpoint-restores', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('executes checkpoint restore adapter with an idempotency key', async () => {
    service.executeCheckpointResumeCheckpointRestore.mockResolvedValue(restoreResult())

    const response = await POST(new Request('http://localhost/api/agentops/graphs/replay/resume-checkpoint-restores', {
      method: 'POST',
      body: JSON.stringify({
        projectId: 'prj_1',
        approvalId: 'papr_1',
        expectedIdempotencyKey: 'checkpoint_restore_adapter:prj_1:pchk_1:prdv_restore:papr_1',
        executedBy: 'operator',
        reason: 'Apply checkpoint projection.',
      }),
    }))

    expect(response.status).toBe(200)
    expect(service.executeCheckpointResumeCheckpointRestore).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_1',
      expectedIdempotencyKey: 'checkpoint_restore_adapter:prj_1:pchk_1:prdv_restore:papr_1',
      executedBy: 'operator',
      reason: 'Apply checkpoint projection.',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestoreResultSchema.parse(body.result).status).toBe('executed')
  })

  it('rejects invalid request bodies', async () => {
    const response = await POST(new Request('http://localhost/api/agentops/graphs/replay/resume-checkpoint-restores', {
      method: 'POST',
      body: JSON.stringify({ projectId: 'prj_1' }),
    }))

    expect(response.status).toBe(400)
    expect(service.executeCheckpointResumeCheckpointRestore).not.toHaveBeenCalled()
  })

  it('maps idempotency conflict to 409', async () => {
    service.executeCheckpointResumeCheckpointRestore.mockRejectedValue(
      new service.GraphRuntimeGateServiceError('conflict', 'GRAPH_RUNTIME_CHECKPOINT_RESTORE_IDEMPOTENCY_CONFLICT'),
    )

    const response = await POST(new Request('http://localhost/api/agentops/graphs/replay/resume-checkpoint-restores', {
      method: 'POST',
      body: JSON.stringify({
        projectId: 'prj_1',
        expectedIdempotencyKey: 'wrong',
        executedBy: 'operator',
      }),
    }))

    expect(response.status).toBe(409)
  })
})

function restoreResult() {
  return {
    id: 'crcr_prdv_restore_applied',
    projectId: 'prj_1',
    status: 'executed',
    adapterGateId: 'crcra_prdv_restore',
    restoreVerificationId: 'crrpv_prdv_restore',
    checkpointId: 'pchk_1',
    restoreRecoveryDecisionId: 'prdv_restore_applied',
    sourceRecoveryDecisionId: 'prdv_resume',
    resumeApprovalId: 'papr_1',
    preRestoreCheckpointId: 'pchk_1',
    auditEventId: 'pevt_restore_applied',
    outboxId: 'pobx_restore_applied',
    idempotencyKey: 'checkpoint_restore_adapter:prj_1:pchk_1:prdv_restore:papr_1',
    restoredProjection: {
      projectStatus: 'active',
      projectVersion: 1,
      latestEventOrdinal: 5,
      taskCounts: { READY: 1 },
      pendingApprovalIds: [],
      failedTaskIds: [],
      expiredLeaseTaskIds: [],
    },
    executedWrites: 3,
    writeOrder: [
      'verify_checkpoint_restore_adapter_gate',
      'capture_pre_restore_checkpoint_reference',
      'insert_checkpoint_restore_applied_decision',
      'append_checkpoint_restore_audit_event',
      'enqueue_checkpoint_restore_projection_evidence',
      'verify_checkpoint_restore_result',
    ],
    forbiddenRuntimeActions: ['agentrunner_dispatch', 'queue_mutation', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_adapter_projection_only_no_runner_dispatch',
    evidence: [{ kind: 'handoff', id: 'pevt_restore_applied', label: 'checkpoint.resume.checkpoint_restore.applied' }],
    executedAt: 1,
  }
}
