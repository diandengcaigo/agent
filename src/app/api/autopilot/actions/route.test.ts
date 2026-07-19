import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getAutopilotActionGateSnapshot: vi.fn(),
}))

vi.mock('@/server/autopilot-action-gate-service', () => service)

import { AutopilotActionGateSnapshotSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/autopilot/actions', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns the Autopilot action gate snapshot', async () => {
    service.getAutopilotActionGateSnapshot.mockResolvedValue({
      generatedAt: 1,
      summary: { candidates: 1, dryRunOnly: 0, requiresApproval: 1, blocked: 0 },
      candidates: [
        {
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
          nextStep: 'Open the project recovery center.',
        },
      ],
    })

    const response = await GET()

    expect(response.status).toBe(200)
    const body = await response.json()
    expect(AutopilotActionGateSnapshotSchema.parse(body.actionGate).candidates[0].gateDecision).toBe('requires_human_approval')
  })
})
