import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeRestorePostMutationVerification: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeRestorePostMutationVerificationSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/resume-restore-verifications', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint resume restore post-mutation verification', async () => {
    service.getCheckpointResumeRestorePostMutationVerification.mockResolvedValue(verificationResult())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-restore-verifications?projectId=prj_1&approvalId=papr_1'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeRestorePostMutationVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_1',
    })
    const body = await response.json()
    expect(CheckpointResumeRestorePostMutationVerificationSchema.parse(body.verification).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-restore-verifications'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeRestorePostMutationVerification).not.toHaveBeenCalled()
  })
})

function verificationResult() {
  return {
    id: 'crrpv_prdv_restore',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    restoreRecoveryDecisionId: 'prdv_restore',
    sourceRecoveryDecisionId: 'prdv_resume',
    resumeApprovalId: 'papr_1',
    checkpointId: 'pchk_1',
    restoreMutationDryRunId: 'crrmd_prdv_resume',
    restoreExecutionPlanId: 'crrep_prdv_resume',
    idempotencyKey: 'checkpoint_restore:prj_1:pchk_1:prdv_resume:papr_1',
    auditEventId: 'pevt_restore',
    outboxId: 'pobx_restore',
    graphProjectionStatus: 'executed',
    checks: [
      { id: 'restore-intent-decision-present', status: 'pass', detail: 'Restore intent exists.', evidenceId: 'prdv_restore' },
      { id: 'source-resume-decision-present', status: 'pass', detail: 'Source decision exists.', evidenceId: 'prdv_resume' },
      { id: 'restore-audit-event-present', status: 'pass', detail: 'Audit exists.', evidenceId: 'pevt_restore' },
      { id: 'restore-outbox-present', status: 'pass', detail: 'Outbox exists.', evidenceId: 'pobx_restore' },
      { id: 'graph-projection-executed', status: 'pass', detail: 'Projection executed.', evidenceId: 'pevt_restore' },
      { id: 'runtime-still-gated', status: 'pass', detail: 'Runtime still gated.', evidenceId: null },
    ],
    forbiddenRuntimeActions: ['checkpoint_restore', 'agentrunner_dispatch'],
    executionPolicy: 'restore_post_mutation_verify_only_no_runtime_restore',
    evidence: [{ kind: 'handoff', id: 'pevt_restore', label: 'checkpoint.resume.restore.intent_recorded' }],
    generatedAt: 1,
  }
}
