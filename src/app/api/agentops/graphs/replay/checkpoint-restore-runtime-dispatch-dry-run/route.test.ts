import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getCheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun: vi.fn(),
  GraphRuntimeGateServiceError: class GraphRuntimeGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'GraphRuntimeGateServiceError'
    }
  },
}))

vi.mock('@/server/graph-runtime-gate-service', () => service)

import { CheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRunSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/agentops/graphs/replay/checkpoint-restore-runtime-dispatch-dry-run', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns checkpoint restore runtime resume dispatch dry-run', async () => {
    service.getCheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun.mockResolvedValue(dispatchDryRunResult())

    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-dispatch-dry-run?projectId=prj_1&approvalId=papr_1'))

    expect(response.status).toBe(200)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_1',
    })
    const body = await response.json()
    expect(CheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRunSchema.parse(body.dryRun).status).toBe('ready')
  })

  it('requires projectId', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-dispatch-dry-run'))

    expect(response.status).toBe(400)
    expect(service.getCheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun).not.toHaveBeenCalled()
  })
})

function dispatchDryRunResult() {
  return {
    id: 'crcrdd_prdv_restore_applied',
    projectId: 'prj_1',
    status: 'ready',
    issueCount: 0,
    blockedReasons: [],
    executionGateStatus: 'ready',
    executionGateIssueCount: 0,
    executionGateId: 'crcreg_prdv_restore_applied',
    runtimeExecutionPlanId: 'crcrep_prdv_restore_applied',
    checkpointRestoreDecisionId: 'prdv_restore_applied',
    resumeApprovalId: 'papr_1',
    checkpointId: 'pchk_1',
    idempotencyKey: 'checkpoint_restore_runtime_resume:prj_1:pchk_1:prdv_restore_applied:papr_1',
    dispatchIdempotencyKey: 'checkpoint.restore.runtime_resume.dispatch_requested:checkpoint_restore_runtime_resume:prj_1:pchk_1:prdv_restore_applied:papr_1',
    duplicateDispatchEventId: null,
    activeTaskLeaseIds: [],
    activeWorkerLeaseIds: [],
    killSwitchRequired: true,
    expectedEffects: [
      { domain: 'runner_dispatch', count: 1, mode: 'simulated', detail: 'Would dispatch.' },
      { domain: 'runner_queue', count: 1, mode: 'simulated', detail: 'Would enqueue.' },
      { domain: 'task_lease', count: 0, mode: 'unchanged', detail: 'No task lease changes.' },
      { domain: 'worker_lease', count: 0, mode: 'unchanged', detail: 'No worker lease changes.' },
      { domain: 'project_event', count: 1, mode: 'simulated', detail: 'Would append event.' },
      { domain: 'langgraph_adapter', count: 0, mode: 'forbidden', detail: 'LangGraph forbidden.' },
    ],
    checks: [
      { id: 'execution-gate-ready', status: 'pass', detail: 'Gate ready.', evidenceId: 'pevt_runtime_planned' },
      { id: 'dispatch-idempotency-key-available', status: 'pass', detail: 'Key ready.', evidenceId: 'pevt_runtime_planned' },
      { id: 'duplicate-dispatch-event-absent', status: 'pass', detail: 'No duplicate.', evidenceId: null },
      { id: 'no-active-task-leases', status: 'pass', detail: 'No task leases.', evidenceId: null },
      { id: 'no-active-worker-leases', status: 'pass', detail: 'No worker leases.', evidenceId: null },
      { id: 'kill-switch-required', status: 'pass', detail: 'Kill switch required.', evidenceId: 'pevt_runtime_planned' },
      { id: 'runner-dispatch-simulated-only', status: 'pass', detail: 'Simulated only.', evidenceId: 'pevt_runtime_planned' },
      { id: 'langgraph-still-forbidden', status: 'pass', detail: 'LangGraph forbidden.', evidenceId: 'pevt_runtime_planned' },
    ],
    forbiddenRuntimeActions: ['agentrunner_dispatch', 'queue_mutation', 'task_mutation', 'lease_release', 'langgraph_adapter'],
    executionPolicy: 'checkpoint_restore_runtime_resume_dispatch_dry_run_only_no_runner_dispatch',
    evidence: [{ kind: 'handoff', id: 'pevt_runtime_planned', label: 'checkpoint.restore.runtime_resume.planned' }],
    generatedAt: 1,
  }
}
