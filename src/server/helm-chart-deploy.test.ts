import { describe, expect, it } from 'vitest'

import { getHelmChartDeploySummary } from './helm-chart-deploy'

describe('helm-chart-deploy', () => {
  it('summarizes deploy readiness without pretending deploy wiring is complete', () => {
    const summary = getHelmChartDeploySummary()

    expect(summary.chartScaffoldReady).toBe(true)
    expect(summary.renderPathReady).toBeDefined()
    expect(summary.deployPathReady).toBe(false)
    expect(summary.releaseFlowReady).toBe(true)
    expect(summary.status).toBe('warn')
    expect(summary.checks.some((check) => check.id === 'deploy-path' && check.status === 'warn')).toBe(true)
  })
})
