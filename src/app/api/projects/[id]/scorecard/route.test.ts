import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getProjectScorecard: vi.fn(),
}))

vi.mock('@/server/project-scorecard-service', () => service)

import { GET } from './route'

describe('/api/projects/[id]/scorecard', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns the project scorecard', async () => {
    service.getProjectScorecard.mockResolvedValue({
      projectId: 'prj_1',
      projectName: 'PAAC',
      projectGoal: 'Scorecard',
      summary: {
        status: 'BLOCKED',
        blockers: ['staffing: missing backups'],
        nextStep: 'Fix staffing first',
      },
      performance: {
        total: 5,
        completed: 3,
        inProgress: 1,
        blocked: 1,
        completionRate: 60,
        statusSummary: {
          READY: 1,
          RUNNING: 1,
          WAITING_DEPENDENCY: 1,
          COMPLETED: 3,
          CANCELLED: 0,
        },
      },
      health: {
        workIntake: 'READY',
        staffing: 'BLOCKED',
        teamCharter: 'READY',
        decisionLedger: 'READY',
        overall: 'BLOCKED',
        blockers: ['staffing: missing backups'],
      },
      finance: {
        budgetTokens: 1000,
        budgetCostMicros: 5_000_000,
        spentTokens: 250,
        spentCostMicros: 1_200_000,
        tokenUtilizationPercent: 25,
        costUtilizationPercent: 24,
        remainingBudgetTokens: 750,
        remainingBudgetCostMicros: 3_800_000,
        stopLossTriggered: false,
      },
      learning: {
        memories: 4,
        lessons: 2,
        conventions: 1,
        retros: 1,
        latestRetroAt: 1710000000000,
        recentLessons: ['Keep gates independent'],
        recentLessonSources: ['retro'],
      },
    })

    const response = await GET(new Request('http://localhost/api/projects/prj_1/scorecard'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      scorecard: {
        projectId: 'prj_1',
        summary: { status: 'BLOCKED' },
        performance: { completionRate: 60 },
        health: { overall: 'BLOCKED' },
      },
      snapshot: {
        projectId: 'prj_1',
        summary: { status: 'BLOCKED' },
        performance: { completionRate: 60 },
        health: { overall: 'BLOCKED' },
      },
    })
  })
})
