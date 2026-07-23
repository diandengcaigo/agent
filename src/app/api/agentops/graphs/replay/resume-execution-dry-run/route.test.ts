import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeExecutionDryRun: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeExecutionDryRunSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/resume-execution-dry-run', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint resume execution dry-run', async () => {
    service.getCheckpointResumeExecutionDryRun.mockResolvedValue(executionDryRun())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-execution-dry-run?projectId=prj_1&approvalId=papr_resume'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeExecutionDryRun).toHaveBeenCalledWith({ projectId: 'prj_1', approvalId: 'papr_resume' })
    const body = await response.json()
    expect(CheckpointResumeExecutionDryRunSchema.parse(body.dryRun).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-execution-dry-run'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeExecutionDryRun).not.toHaveBeenCalled()
  })
})

function executionDryRun() {
  return {
    id: 'cred_papr_resume',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    writePlanId: 'crwp_papr_resume',
    idempotencyKey: 'checkpoint_resume:prj_1:pchk_1:papr_resume:v2',
    duplicateDecisionId: null,
    resumeApprovalId: 'papr_resume',
    expectedApprovalVersion: 2,
    checkpointId: 'pchk_1',
    validationChecks: [{ id: 'write-plan-ready', status: 'pass', detail: 'Write plan is ready.' }],
    impacts: [
      {
        id: 'checkpoint-resume-decision',
        domain: 'recovery_decision',
        status: 'simulated',
        detail: 'Would insert decision.',
        expectedWrites: 1,
      },
    ],
    rollbackPrerequisites: ['Capture pre-resume checkpoint id.'],
    executionPolicy: 'execution_dry_run_only_no_mutation',
    evidence: [{ kind: 'approval', id: 'papr_resume', label: 'APPROVED' }],
    generatedAt: 1,
  }
}
