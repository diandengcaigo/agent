import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getAutopilotApprovalGateSnapshot: vi.fn(),
  createAutopilotApprovalRequest: vi.fn(),
  AutopilotApprovalGateServiceError: class AutopilotApprovalGateServiceError extends Error {
    constructor(message: string, public readonly code: string) {
      super(message)
      this.name = 'AutopilotApprovalGateServiceError'
    }
  },
}))

vi.mock('@/server/autopilot-approval-gate-service', () => service)

import { AutopilotApprovalGateSnapshotSchema } from '@/shared/roadmap-domain-contracts'

import { GET, POST } from './route'

describe('/api/autopilot/approvals', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns approval gate snapshot', async () => {
    service.getAutopilotApprovalGateSnapshot.mockResolvedValue({
      generatedAt: 1,
      summary: { candidates: 1, alreadyRequested: 0, creatable: 1, blocked: 0 },
      items: [
        {
          candidate: approvalCandidate(),
          approvalId: null,
          approvalStatus: null,
          canCreateApproval: true,
          blockedReason: null,
        },
      ],
    })

    const response = await GET()

    expect(response.status).toBe(200)
    const body = await response.json()
    expect(AutopilotApprovalGateSnapshotSchema.parse(body.approvalGate).summary.creatable).toBe(1)
  })

  it('creates an approval request for a candidate', async () => {
    service.createAutopilotApprovalRequest.mockResolvedValue({
      approval: { id: 'approval_1', status: 'REQUESTED' },
      candidate: approvalCandidate(),
      created: true,
    })

    const response = await POST(jsonRequest({
      candidateId: 'action:project-task:ptsk_1:failed:requeue-failed-tasks',
      requestedBy: 'operator',
    }))

    expect(response.status).toBe(201)
    expect(service.createAutopilotApprovalRequest).toHaveBeenCalledWith({
      candidateId: 'action:project-task:ptsk_1:failed:requeue-failed-tasks',
      requestedBy: 'operator',
    })
  })
})

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/autopilot/approvals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function approvalCandidate() {
  return {
    id: 'action:project-task:ptsk_1:failed:requeue-failed-tasks',
    issueId: 'project-task:ptsk_1:failed',
    projectId: 'prj_1',
    action: 'requeue_failed_tasks',
    risk: 'medium',
    gateDecision: 'requires_human_approval',
    reason: 'Requeue changes task state.',
    targetEndpoint: '/api/projects/prj_1/recovery',
    sideEffect: 'project_recovery_write',
    evidence: [{ kind: 'event', id: 'ptsk_1', label: 'Failed project task' }],
    nextStep: 'Open project recovery.',
  }
}
