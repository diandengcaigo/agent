import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getAutopilotTriageSnapshot: vi.fn(),
}))

vi.mock('@/server/autopilot-triage-service', () => service)

import { AutopilotTriageSnapshotSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/autopilot', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns autopilot triage snapshot', async () => {
    service.getAutopilotTriageSnapshot.mockResolvedValue({
      generatedAt: 1,
      summary: { issues: 1, lowRisk: 0, mediumRisk: 1, highRisk: 0, manualReview: 0, automaticEligible: 1 },
      issues: [
        {
          id: 'project-task:ptsk_1:failed',
          source: 'project_task',
          sourceId: 'ptsk_1',
          projectId: 'prj_1',
          title: 'Failed task',
          classification: 'failed_task',
          risk: 'medium',
          strategy: 'requeue_task',
          evidence: [{ kind: 'event', id: 'ptsk_1', label: 'Failed project task' }],
          nextAction: 'Review task evidence.',
          createdAt: 1,
        },
      ],
    })

    const response = await GET()

    expect(response.status).toBe(200)
    const body = await response.json()
    expect(AutopilotTriageSnapshotSchema.parse(body.autopilot).issues[0].strategy).toBe('requeue_task')
  })
})
