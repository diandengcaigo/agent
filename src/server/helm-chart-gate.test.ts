import { describe, expect, it } from 'vitest'

import { summarizeHelmChartGate } from './helm-chart-gate'

describe('helm-chart-gate', () => {
  it('summarizes chart scaffold and render readiness', () => {
    const summary = summarizeHelmChartGate(
      'apiVersion: v2\nname: agenthub\n',
      'replicaCount: 1\n',
      'kind: Deployment\n',
      'kind: Service\n',
      'helpers',
      'notes',
      {
        id: 'helm-cli',
        title: 'Helm CLI',
        target: 'helm CLI should be available for render and deploy checks.',
        status: 'pass',
        current: 'helm CLI reachable',
        evidence: ['helm version v3.15.0'],
      },
      {
        id: 'render-path',
        title: 'Render path',
        target: 'helm template should render the chart successfully.',
        status: 'pass',
        current: 'helm template rendered successfully',
        evidence: ['rendered manifest'],
      },
    )

    expect(summary.chartScaffoldReady).toBe(true)
    expect(summary.templateScaffoldReady).toBe(true)
    expect(summary.helmCliReady).toBe(true)
    expect(summary.renderPathReady).toBe(true)
    expect(summary.deployPathReady).toBe(false)
    expect(summary.totalSignals).toBe(5)
    expect(summary.passedSignals).toBe(4)
    expect(summary.failedSignals).toBe(0)
    expect(summary.checks.map((check) => check.id)).toEqual([
      'chart-scaffold',
      'template-scaffold',
      'helm-cli',
      'render-path',
      'deploy-path',
    ])
  })
})
