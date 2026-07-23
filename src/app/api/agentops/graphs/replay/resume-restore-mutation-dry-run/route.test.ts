import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeRestoreMutationDryRun: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeRestoreMutationDryRunSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/resume-restore-mutation-dry-run', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint resume restore mutation dry-run', async () => {
    service.getCheckpointResumeRestoreMutationDryRun.mockResolvedValue(dryRun())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-restore-mutation-dry-run?projectId=prj_1&approvalId=papr_resume'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeRestoreMutationDryRun).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_resume',
    })
    const body = await response.json()
    expect(CheckpointResumeRestoreMutationDryRunSchema.parse(body.dryRun).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-restore-mutation-dry-run'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeRestoreMutationDryRun).not.toHaveBeenCalled()
  })
})

function dryRun() {
  return {
    id: 'crrmd_prdv_1',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    restoreExecutionPlanId: 'crrep_prdv_1',
    restoreExecutionPlanStatus: 'ready',
    recoveryDecisionId: 'prdv_1',
    resumeApprovalId: 'papr_resume',
    checkpointId: 'pchk_1',
    idempotencyKey: 'checkpoint_restore:prj_1:pchk_1:prdv_1:papr_resume',
    duplicateEventId: null,
    cursorDelta: 2,
    validationChecks: [
      {
        id: 'restore-execution-plan-ready',
        status: 'pass',
        detail: 'Plan ready.',
        evidenceId: 'crrep_prdv_1',
      },
      {
        id: 'runner-state-unchanged',
        status: 'pass',
        detail: 'Runner unchanged.',
        evidenceId: null,
      },
    ],
    impacts: [
      {
        id: 'checkpoint-snapshot-apply',
        domain: 'checkpoint',
        status: 'simulated',
        detail: 'Would apply snapshot.',
        expectedWrites: 1,
      },
      {
        id: 'runner-state',
        domain: 'runner_state',
        status: 'unchanged',
        detail: 'Runner unchanged.',
        expectedWrites: 0,
      },
    ],
    forbiddenRuntimeActions: ['checkpoint_restore', 'agentrunner_dispatch'],
    executionPolicy: 'restore_mutation_dry_run_only_no_mutation',
    evidence: [{ kind: 'checkpoint', id: 'pchk_1', label: 'Checkpoint' }],
    generatedAt: 1,
  }
}
