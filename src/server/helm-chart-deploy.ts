import { existsSync } from 'node:fs'

import { getHelmChartGateSummary } from './helm-chart-gate'

export interface HelmChartDeployCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface HelmChartDeploySummary {
  chartScaffoldReady: boolean
  renderPathReady: boolean
  deployPathReady: boolean
  releaseFlowReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: HelmChartDeployCheck[]
}

export function getHelmChartDeploySummary(): HelmChartDeploySummary {
  const gate = getHelmChartGateSummary()
  const chartScaffoldReady = gate.chartScaffoldReady && gate.templateScaffoldReady
  const renderPathReady = gate.renderPathReady
  const releaseFlowReady = existsSync('docs/paac-helm-chart-operator.md') && existsSync('docs/paac-helm-chart-gate.md')
  const deployPathReady = false

  const checks: HelmChartDeployCheck[] = [
    {
      id: 'chart-scaffold',
      title: 'Chart scaffold',
      target: 'Chart scaffold should exist before deployment wiring starts.',
      status: chartScaffoldReady ? 'pass' : 'fail',
      current: chartScaffoldReady ? 'Chart scaffold present' : 'Chart scaffold incomplete',
      evidence: ['charts/agenthub/Chart.yaml', 'charts/agenthub/values.yaml', 'charts/agenthub/templates'],
    },
    {
      id: 'render-path',
      title: 'Render path',
      target: 'helm template should still render the chart.',
      status: renderPathReady ? 'pass' : 'warn',
      current: renderPathReady ? 'Render path ready' : 'Render path not verified on this machine',
      evidence: ['src/server/helm-chart-gate.ts', 'src/server/helm-chart-gate.test.ts'],
    },
    {
      id: 'release-flow',
      title: 'Release flow',
      target: 'Chart install / upgrade should be described before deploy wiring starts.',
      status: releaseFlowReady ? 'pass' : 'fail',
      current: releaseFlowReady ? 'Release flow docs present' : 'Release flow docs missing',
      evidence: ['docs/paac-helm-chart-operator.md', 'docs/paac-helm-chart-gate.md'],
    },
    {
      id: 'deploy-path',
      title: 'Deploy path',
      target: 'Chart deploy path should not be mistaken as complete.',
      status: 'warn',
      current: 'Deploy path remains pending',
      evidence: ['docs/paac-helm-chart-operator.md', 'docs/paac-helm-chart-gate.md'],
    },
  ]

  const failedSignals = checks.filter((check) => check.status === 'fail').length
  const status: 'pass' | 'warn' | 'fail' = failedSignals > 0 ? 'fail' : 'warn'

  return {
    chartScaffoldReady,
    renderPathReady,
    deployPathReady,
    releaseFlowReady,
    status,
    current: renderPathReady
      ? 'Helm chart render is ready, but deploy wiring remains pending.'
      : 'Helm chart deploy readiness is incomplete.',
    controls: [
      'Keep local compose as the current delivery path.',
      'Treat Helm as a future deployment shape only.',
      'Do not mark deploy path as complete until chart install / upgrade is wired into the release flow.',
    ],
    evidence: [
      'charts/agenthub/Chart.yaml',
      'charts/agenthub/values.yaml',
      'charts/agenthub/templates/deployment.yaml',
      'charts/agenthub/templates/service.yaml',
      'charts/agenthub/templates/_helpers.tpl',
      'charts/agenthub/templates/NOTES.txt',
      'docs/paac-helm-chart.md',
      'docs/paac-helm-chart-operator.md',
      'docs/paac-helm-chart-gate.md',
      'src/server/helm-chart-gate.ts',
    ],
    checks,
  }
}
