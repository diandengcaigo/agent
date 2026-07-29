import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeDryRun: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreRuntimeResumeDryRunSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-dry-run', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime resume dry-run', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeDryRun.mockResolvedValue(dryRunResult())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-dry-run?projectId=prj_1&approvalId=papr_1'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeDryRun).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_1',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestoreRuntimeResumeDryRunSchema.parse(body.dryRun).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-dry-run'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeDryRun).not.toHaveBeenCalled()
  })
})

function dryRunResult() {
  return {
    id: 'crcrd_prdv_restore_applied',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    runtimeExecutionPlanId: 'crcrep_prdv_restore_applied',
    runtimeExecutionPlanStatus: 'ready',
    runtimeExecutionPlanIssueCount: 0,
    checkpointRestoreDecisionId: 'prdv_restore_applied',
    resumeApprovalId: 'papr_1',
    checkpointId: 'pchk_1',
    idempotencyKey: 'checkpoint_restore_runtime_resume:prj_1:pchk_1:prdv_restore_applied:papr_1',
    duplicateEventId: null,
    expectedWrites: [
      { domain: 'runtime_resume_audit_event', count: 1, detail: 'Future audit evidence.' },
      { domain: 'runtime_resume_outbox', count: 1, detail: 'Future outbox evidence.' },
      { domain: 'runner_dispatch', count: 0, detail: 'Runner not dispatched.' },
      { domain: 'runner_queue', count: 0, detail: 'Queue unchanged.' },
      { domain: 'task_lease', count: 0, detail: 'Leases unchanged.' },
      { domain: 'langgraph_adapter', count: 0, detail: 'LangGraph forbidden.' },
    ],
    simulationChecks: [
      { id: 'runtime-execution-plan-ready', status: 'pass', detail: 'Plan ready.', evidenceId: 'crcrep_prdv_restore_applied' },
      { id: 'idempotency-key-available', status: 'pass', detail: 'Key available.', evidenceId: 'checkpoint_restore_runtime_resume:prj_1:pchk_1:prdv_restore_applied:papr_1' },
      { id: 'duplicate-idempotency-absent', status: 'pass', detail: 'No duplicate.', evidenceId: null },
      { id: 'expected-writes-bounded', status: 'pass', detail: 'Writes bounded.', evidenceId: null },
      { id: 'runner-dispatch-still-forbidden', status: 'pass', detail: 'Runner forbidden.', evidenceId: 'pevt_restore_applied' },
      { id: 'runner-queue-unchanged', status: 'pass', detail: 'Queue unchanged.', evidenceId: null },
      { id: 'task-lease-unchanged', status: 'pass', detail: 'Leases unchanged.', evidenceId: null },
      { id: 'langgraph-still-forbidden', status: 'pass', detail: 'LangGraph forbidden.', evidenceId: 'pevt_restore_applied' },
    ],
    forbiddenRuntimeActions: ['agentrunner_dispatch', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_resume_dry_run_only_no_runner_dispatch',
    evidence: [{ kind: 'handoff', id: 'pevt_restore_applied', label: 'checkpoint.resume.checkpoint_restore.applied' }],
    generatedAt: 1,
  }
}
