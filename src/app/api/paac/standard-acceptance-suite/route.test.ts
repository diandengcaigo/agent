import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getPaacStandardAcceptanceSuiteSummary: vi.fn(),
}))

vi.mock('@/server/paac-standard-acceptance-suite', () => service)

import { GET } from './route'

beforeEach(() => {
  service.getPaacStandardAcceptanceSuiteSummary.mockReset()
})

describe('/api/paac/standard-acceptance-suite', () => {
  it('returns the standard acceptance suite summary', async () => {
    service.getPaacStandardAcceptanceSuiteSummary.mockResolvedValue({
      scenarioCount: 4,
      multiAgentScenarioCount: 4,
      hardGateCount: 4,
      recoveryRequirementCount: 4,
      maxScenarioCostMicros: 90_000_000,
      totalCostBudgetMicros: 235_000_000,
      checks: [],
      scenarios: [],
      evidence: [],
    })

    const response = await GET()
    const body = (await response.json()) as { scenarioCount: number }

    expect(response.status).toBe(200)
    expect(body.scenarioCount).toBe(4)
  })
})
