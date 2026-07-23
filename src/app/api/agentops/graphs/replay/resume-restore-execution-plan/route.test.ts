import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeRestoreExecutionPlan: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeRestoreExecutionPlanSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/resume-restore-execution-plan', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint resume restore execution plan', async () => {
    service.getCheckpointResumeRestoreExecutionPlan.mockResolvedValue(plan())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-restore-execution-plan?projectId=prj_1&approvalId=papr_resume'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeRestoreExecutionPlan).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_resume',
    })
    const body = await response.json()
    expect(CheckpointResumeRestoreExecutionPlanSchema.parse(body.plan).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/resume-restore-execution-plan'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeRestoreExecutionPlan).not.toHaveBeenCalled()
  })
})

function plan() {
  return {
    id: 'crrep_prdv_1',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    restoreReadinessId: 'crrr_prdv_1',
    restoreReadinessStatus: 'ready',
    recoveryDecisionId: 'prdv_1',
    resumeApprovalId: 'papr_resume',
    checkpointId: 'pchk_1',
    idempotencyKey: 'checkpoint_restore:prj_1:pchk_1:prdv_1:papr_resume',
    touchedDomains: [
      { id: 'checkpoint_snapshot', mode: 'future_write', detail: 'Would apply snapshot.', expectedWrites: 1 },
      { id: 'runner_state', mode: 'unchanged', detail: 'Runner unchanged.', expectedWrites: 0 },
    ],
    writeOrder: [
      'verify_restore_readiness',
      'capture_pre_restore_snapshot',
      'apply_checkpoint_snapshot',
      'advance_project_event_cursor',
      'append_restore_audit_event',
      'mark_restore_decision_applied',
      'verify_restored_projection',
    ],
    rollbackPrerequisites: ['Capture pre-restore checkpoint.'],
    humanConfirmationPoints: ['Operator confirms restore plan.'],
    forbiddenRuntimeActions: ['checkpoint_restore', 'agentrunner_dispatch'],
    executionPolicy: 'restore_execution_plan_only_no_mutation',
    evidence: [{ kind: 'checkpoint', id: 'pchk_1', label: 'Checkpoint' }],
    generatedAt: 1,
  }
}
