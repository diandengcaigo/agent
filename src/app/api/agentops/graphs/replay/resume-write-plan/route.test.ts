import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeWritePlan: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeWritePlanSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/resume-write-plan', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint resume write plan', async () => {
    service.getCheckpointResumeWritePlan.mockResolvedValue(writePlan())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-write-plan?projectId=prj_1&approvalId=papr_resume'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeWritePlan).toHaveBeenCalledWith({ projectId: 'prj_1', approvalId: 'papr_resume' })
    const body = await response.json()
    expect(CheckpointResumeWritePlanSchema.parse(body.plan).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-write-plan'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeWritePlan).not.toHaveBeenCalled()
  })
})

function writePlan() {
  return {
    id: 'crwp_papr_resume',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    schemaGateId: 'crdsg_papr_resume',
    resumeApprovalId: 'papr_resume',
    expectedApprovalVersion: 2,
    checkpointId: 'pchk_1',
    targetAction: 'checkpoint_resume',
    idempotencyKey: 'checkpoint_resume:prj_1:pchk_1:papr_resume:v2',
    decisionPlan: {
      table: 'project_recovery_decisions',
      action: 'checkpoint_resume',
      status: 'applied',
      checkpointId: 'pchk_1',
      payload: {
        resumeApprovalId: 'papr_resume',
        expectedApprovalVersion: 2,
        checkpointId: 'pchk_1',
        schemaGateId: 'crdsg_papr_resume',
      },
    },
    approvalExecutionPlan: {
      approvalId: 'papr_resume',
      expectedVersion: 2,
      nextStatus: 'EXECUTED',
      executeAfterDecisionWrite: true,
    },
    writeOrder: [
      'verify_approval_version',
      'insert_checkpoint_resume_decision',
      'mark_resume_approval_executed',
      'append_audit_evidence',
      'verify_resume_result',
    ],
    rollbackPrerequisites: ['Capture pre-resume checkpoint id.'],
    validationChecks: [{ id: 'schema-gate-ready', status: 'pass', detail: 'Schema gate is ready.' }],
    forbiddenRuntimeActions: ['agentrunner_dispatch'],
    executionPolicy: 'write_plan_only_no_mutation',
    evidence: [{ kind: 'approval', id: 'papr_resume', label: 'APPROVED' }],
    generatedAt: 1,
  }
}
