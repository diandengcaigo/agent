import { describe, expect, it } from 'vitest'

import { summarizePaacStandardAcceptanceSuite } from './paac-standard-acceptance-suite'

describe('summarizePaacStandardAcceptanceSuite', () => {
  it('reports the fixed multi-agent acceptance set as healthy', () => {
    const summary = summarizePaacStandardAcceptanceSuite({
      enterpriseAcceptanceSignals: ['enterprise acceptance route'],
      chaosSignals: ['chaos suite route'],
      capacitySignals: ['capacity harness route'],
      managementSignals: ['management control surface'],
      docsSignals: ['suite doc', 'evidence hub'],
    })

    expect(summary.scenarioCount).toBe(4)
    expect(summary.multiAgentScenarioCount).toBe(4)
    expect(summary.hardGateCount).toBe(4)
    expect(summary.recoveryRequirementCount).toBe(4)
    expect(summary.totalCostBudgetMicros).toBeLessThanOrEqual(250_000_000)
    expect(summary.checks.every((check) => check.status === 'pass')).toBe(true)
  })

  it('flags missing surfaces or broken scenario definitions', () => {
    const summary = summarizePaacStandardAcceptanceSuite({
      enterpriseAcceptanceSignals: [],
      chaosSignals: ['chaos suite route'],
      capacitySignals: [],
      managementSignals: [],
      docsSignals: [],
    })

    expect(summary.checks.some((check) => check.status === 'fail')).toBe(true)
    expect(summary.checks.find((check) => check.id === 'surface-coverage')?.status).toBe('fail')
  })
})
