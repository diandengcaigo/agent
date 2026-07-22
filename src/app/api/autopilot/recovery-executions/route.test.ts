import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getAutopilotRecoveryExecutionSnapshot: vi.fn(),
  executeAutopilotRecoveryApproval: vi.fn(),
  mapAutopilotRecoveryExecutionError: vi.fn((err: unknown) => ({
    code: err && typeof err === 'object' && 'code' in err ? (err as { code: string }).code : null,
    message: err instanceof Error ? err.message : String(err),
  })),
}))

vi.mock('@/server/autopilot-recovery-execution-service', () => service)

import { AutopilotRecoveryExecutionSnapshotSchema } from '@/shared/roadmap-domain-contracts'

import { GET, POST } from './route'

describe('/api/autopilot/recovery-executions', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns recovery execution snapshot', async () => {
    service.getAutopilotRecoveryExecutionSnapshot.mockResolvedValue({
      generatedAt: 1,
      summary: { approvals: 1, executable: 1, blocked: 0, alreadyExecuted: 0 },
      candidates: [recoveryCandidate()],
    })

    const response = await GET()

    expect(response.status).toBe(200)
    const body = await response.json()
    expect(AutopilotRecoveryExecutionSnapshotSchema.parse(body.recoveryExecution).summary.executable).toBe(1)
  })

  it('executes an approved recovery approval', async () => {
    service.executeAutopilotRecoveryApproval.mockResolvedValue({
      candidate: recoveryCandidate(),
      approval: { id: 'papr_1', status: 'EXECUTED', version: 3 },
      decision: { id: 'prdv_1', action: 'requeue_failed_tasks', status: 'applied' },
      affectedTaskIds: ['ptsk_1'],
    })

    const response = await POST(jsonRequest({
      approvalId: 'papr_1',
      expectedVersion: 2,
      executedBy: 'operator',
    }))

    expect(response.status).toBe(200)
    expect(service.executeAutopilotRecoveryApproval).toHaveBeenCalledWith({
      approvalId: 'papr_1',
      expectedVersion: 2,
      executedBy: 'operator',
    })
  })

  it('rejects blocked recovery approvals', async () => {
    service.executeAutopilotRecoveryApproval.mockRejectedValue(
      Object.assign(new Error('Approval is REQUESTED, not APPROVED.'), {
        code: 'AUTOPILOT_RECOVERY_APPROVAL_NOT_EXECUTABLE',
      }),
    )

    const response = await POST(jsonRequest({
      approvalId: 'papr_1',
      expectedVersion: 1,
      executedBy: 'operator',
    }))

    expect(response.status).toBe(409)
    await expect(response.json()).resolves.toMatchObject({
      code: 'AUTOPILOT_RECOVERY_APPROVAL_NOT_EXECUTABLE',
    })
  })
})

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/autopilot/recovery-executions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function recoveryCandidate() {
  return {
    approvalId: 'papr_1',
    projectId: 'prj_1',
    taskId: 'ptsk_1',
    approvalStatus: 'APPROVED',
    approvalVersion: 2,
    action: 'requeue_failed_tasks',
    risk: 'medium',
    canExecute: true,
    blockedReason: null,
    reason: 'Execute approved requeue.',
    evidence: [{ kind: 'approval', id: 'papr_1', label: 'Approved recovery' }],
    createdAt: 1,
    targetEndpoint: '/api/projects/prj_1/recovery',
  }
}
