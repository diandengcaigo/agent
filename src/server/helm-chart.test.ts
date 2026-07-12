import { describe, expect, it } from 'vitest'

import { buildHelmChartDeploySummary, buildHelmChartGateSummary } from './helm-chart'

const passRunner = (args: string[]) => ({
  ok: true,
  command: `helm ${args.join(' ')}`,
  stdout: 'ok',
  stderr: '',
})

describe('helm-chart summaries', () => {
  it('reports the chart boundary as ready when the local scaffold and commands pass', () => {
    const gate = buildHelmChartGateSummary(passRunner)

    expect(gate.totalSignals).toBe(5)
    expect(gate.chartScaffoldReady).toBe(true)
    expect(gate.templateScaffoldReady).toBe(true)
    expect(gate.helmCliReady).toBe(true)
    expect(gate.renderPathReady).toBe(true)
    expect(gate.deployPathReady).toBe(true)
    expect(gate.passedSignals).toBe(5)
    expect(gate.failedSignals).toBe(0)
    expect(gate.checks).toHaveLength(5)
    expect(gate.evidence.length).toBeGreaterThan(0)
  })

  it('keeps deploy summary aligned with the gate signal set', () => {
    const deploy = buildHelmChartDeploySummary(passRunner)

    expect(deploy.checks).toHaveLength(5)
    expect(deploy.releaseFlowReady).toBe(true)
    expect(deploy.status).toBe('pass')
    expect(deploy.controls).toEqual([
      'helm lint charts/agenthub',
      'helm template agenthub charts/agenthub',
      'helm install --dry-run=client --debug agenthub charts/agenthub',
    ])
  })
})
