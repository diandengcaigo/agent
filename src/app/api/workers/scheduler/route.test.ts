import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getRunnerSchedulerSnapshot: vi.fn(),
}))

vi.mock('@/server/runner-scheduler-service', () => service)

import { RunnerSchedulerSnapshotSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/workers/scheduler', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns the runner scheduler projection', async () => {
    service.getRunnerSchedulerSnapshot.mockResolvedValue({
      generatedAt: 1,
      summary: { workers: 1, online: 1, busy: 0, activeLeases: 0, queuedTasks: 1, noCapacityTasks: 0 },
      queue: [
        {
          taskId: 'ptsk_1',
          projectId: 'prj_1',
          title: 'Ready task',
          status: 'READY',
          requiredCapabilities: ['developer'],
          leaseOwner: null,
          leaseExpiresAt: null,
          candidates: [
            {
              workerId: 'wrk_1',
              workerName: 'runner-dev',
              status: 'online',
              score: 92,
              fit: 'strong',
              reasons: ['Matches developer.'],
              activeLeaseCount: 0,
              currentTaskId: null,
              lastHeartbeatAt: 1,
            },
          ],
          recommendedWorkerId: 'wrk_1',
          schedulingState: 'ready',
          nextAction: 'Candidate runner-dev is the best current fit.',
        },
      ],
    })

    const response = await GET()

    expect(response.status).toBe(200)
    const body = await response.json()
    expect(RunnerSchedulerSnapshotSchema.parse(body.scheduler).queue[0].recommendedWorkerId).toBe('wrk_1')
  })
})
