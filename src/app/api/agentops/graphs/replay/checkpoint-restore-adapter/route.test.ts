import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreAdapterGate: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreAdapterGateSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-adapter', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore adapter gate status', async () => {
    service.getCheckpointResumeCheckpointRestoreAdapterGate.mockResolvedValue(adapterGate())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-adapter?projectId=prj_1&approvalId=papr_1'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreAdapterGate).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_1',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestoreAdapterGateSchema.parse(body.gate).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-adapter'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestoreAdapterGate).not.toHaveBeenCalled()
  })
})

function adapterGate() {
  return {
    id: 'crcra_prdv_restore',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    restoreVerificationId: 'crrpv_prdv_restore',
    restoreVerificationStatus: 'ready',
    restoreRecoveryDecisionId: 'prdv_restore',
    sourceRecoveryDecisionId: 'prdv_resume',
    resumeApprovalId: 'papr_1',
    checkpointId: 'pchk_1',
    checkpointSnapshotAvailable: true,
    auditEventId: 'pevt_restore',
    outboxId: 'pobx_restore',
    restoredProjection: {
      projectStatus: 'active',
      projectVersion: 1,
      latestEventOrdinal: 5,
      taskCounts: { READY: 1 },
      pendingApprovalIds: [],
      failedTaskIds: [],
      expiredLeaseTaskIds: [],
    },
    adapterSteps: [
      'verify_restore_post_mutation_evidence',
      'read_checkpoint_snapshot',
      'derive_restored_project_projection',
      'compare_current_runtime_guards',
      'emit_checkpoint_restore_adapter_gate',
    ],
    checks: [
      { id: 'restore-post-mutation-verification-ready', status: 'pass', detail: 'Verification ready.', evidenceId: 'crrpv_prdv_restore' },
      { id: 'checkpoint-snapshot-readable', status: 'pass', detail: 'Checkpoint readable.', evidenceId: 'pchk_1' },
      { id: 'restore-intent-audit-present', status: 'pass', detail: 'Audit present.', evidenceId: 'pevt_restore' },
      { id: 'restored-projection-derivable', status: 'pass', detail: 'Projection derivable.', evidenceId: 'pchk_1' },
      { id: 'runner-dispatch-still-forbidden', status: 'pass', detail: 'Runner dispatch forbidden.', evidenceId: null },
      { id: 'langgraph-still-forbidden', status: 'pass', detail: 'LangGraph forbidden.', evidenceId: null },
      { id: 'queue-mutation-still-forbidden', status: 'pass', detail: 'Queue mutation forbidden.', evidenceId: null },
    ],
    forbiddenRuntimeActions: ['checkpoint_restore', 'agentrunner_dispatch', 'langgraph_adapter', 'queue_mutation'],
    executionPolicy: 'checkpoint_restore_adapter_gate_only_no_runner_dispatch',
    evidence: [{ kind: 'checkpoint', id: 'pchk_1', label: 'checkpoint' }],
    generatedAt: 1,
  }
}
