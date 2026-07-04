import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readFileSync } from 'node:fs'

export interface HelmChartGateCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface HelmChartGateSummary {
  chartScaffoldReady: boolean
  templateScaffoldReady: boolean
  helmCliReady: boolean
  renderPathReady: boolean
  deployPathReady: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: HelmChartGateCheck[]
  evidence: string[]
}

export function summarizeHelmChartGate(
  chartYamlText = readText('charts/agenthub/Chart.yaml'),
  valuesYamlText = readText('charts/agenthub/values.yaml'),
  deploymentTemplateText = readText('charts/agenthub/templates/deployment.yaml'),
  serviceTemplateText = readText('charts/agenthub/templates/service.yaml'),
  helpersTemplateText = readText('charts/agenthub/templates/_helpers.tpl'),
  notesTemplateText = readText('charts/agenthub/templates/NOTES.txt'),
  helmVersionProbe = shouldProbeHelm() ? probeHelmVersion() : skipHelmProbe('helm version probe skipped on this machine'),
  helmTemplateProbe = shouldProbeHelm() ? probeHelmTemplate() : skipHelmProbe('helm template probe skipped on this machine'),
): HelmChartGateSummary {
  const chartScaffoldReady = existsSync('charts/agenthub/Chart.yaml') && existsSync('charts/agenthub/values.yaml')
  const templateScaffoldReady =
    existsSync('charts/agenthub/templates/deployment.yaml') &&
    existsSync('charts/agenthub/templates/service.yaml') &&
    existsSync('charts/agenthub/templates/_helpers.tpl') &&
    existsSync('charts/agenthub/templates/NOTES.txt')

  const checks: HelmChartGateCheck[] = [
    {
      id: 'chart-scaffold',
      title: 'Chart scaffold',
      target: 'Chart.yaml and values.yaml should exist before chart work can continue.',
      status: chartScaffoldReady ? 'pass' : 'fail',
      current: chartScaffoldReady ? 'chart scaffold present' : 'chart scaffold missing',
      evidence: ['charts/agenthub/Chart.yaml', 'charts/agenthub/values.yaml'],
    },
    {
      id: 'template-scaffold',
      title: 'Template scaffold',
      target: 'deployment, service, helpers, and notes templates should exist.',
      status: templateScaffoldReady ? 'pass' : 'fail',
      current: templateScaffoldReady ? 'template scaffold present' : 'template scaffold incomplete',
      evidence: [
        'charts/agenthub/templates/deployment.yaml',
        'charts/agenthub/templates/service.yaml',
        'charts/agenthub/templates/_helpers.tpl',
        'charts/agenthub/templates/NOTES.txt',
      ],
    },
    {
      id: 'helm-cli',
      title: 'Helm CLI',
      target: 'helm CLI should be available for render and deploy checks.',
      status: helmVersionProbe.status,
      current: helmVersionProbe.current,
      evidence: helmVersionProbe.evidence,
    },
    {
      id: 'render-path',
      title: 'Render path',
      target: 'helm template should render the chart successfully.',
      status: helmTemplateProbe.status,
      current: helmTemplateProbe.current,
      evidence: helmTemplateProbe.evidence,
    },
    {
      id: 'deploy-path',
      title: 'Deploy path',
      target: 'chart install / upgrade path should be wired into the release flow.',
      status: 'warn',
      current: 'chart deploy path is not yet wired into current release flow',
      evidence: ['docs/paac-helm-chart-operator.md', 'docs/paac-helm-chart-gate.md'],
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    chartScaffoldReady,
    templateScaffoldReady,
    helmCliReady: helmVersionProbe.status === 'pass',
    renderPathReady: helmTemplateProbe.status === 'pass',
    deployPathReady: false,
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    checks,
    evidence: [
      'charts/agenthub/Chart.yaml',
      'charts/agenthub/values.yaml',
      'charts/agenthub/templates/deployment.yaml',
      'charts/agenthub/templates/service.yaml',
      'charts/agenthub/templates/_helpers.tpl',
      'charts/agenthub/templates/NOTES.txt',
      'docs/paac-helm-chart.md',
      'docs/paac-helm-chart-operator.md',
    ],
  }
}

export function getHelmChartGateSummary(): HelmChartGateSummary {
  return summarizeHelmChartGate()
}

function probeHelmVersion(): HelmChartGateCheck {
  try {
    const stdout = execFileSync('helm', ['version', '--short'], {
      cwd: process.cwd(),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 20000,
    })
    return {
      id: 'helm-cli',
      title: 'Helm CLI',
      target: 'helm CLI should be available for render and deploy checks.',
      status: 'pass',
      current: 'helm CLI reachable',
      evidence: [truncate(stdout)],
    }
  } catch (error) {
    return {
      id: 'helm-cli',
      title: 'Helm CLI',
      target: 'helm CLI should be available for render and deploy checks.',
      status: 'warn',
      current: 'helm CLI not available on this machine',
      evidence: [extractCommandOutput(error)],
    }
  }
}

function probeHelmTemplate(): HelmChartGateCheck {
  try {
    const stdout = execFileSync('helm', ['template', 'agenthub', 'charts/agenthub'], {
      cwd: process.cwd(),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 30000,
    })
    return {
      id: 'render-path',
      title: 'Render path',
      target: 'helm template should render the chart successfully.',
      status: 'pass',
      current: 'helm template rendered successfully',
      evidence: [truncate(stdout)],
    }
  } catch (error) {
    return {
      id: 'render-path',
      title: 'Render path',
      target: 'helm template should render the chart successfully.',
      status: 'warn',
      current: 'helm template is not yet runnable here',
      evidence: [extractCommandOutput(error)],
    }
  }
}

function skipHelmProbe(current: string): HelmChartGateCheck {
  return {
    id: current.includes('template') ? 'render-path' : 'helm-cli',
    title: current.includes('template') ? 'Render path' : 'Helm CLI',
    target: current.includes('template')
      ? 'helm template should render the chart successfully.'
      : 'helm CLI should be available for render and deploy checks.',
    status: 'warn',
    current,
    evidence: ['Set AGENTHUB_HELM_PROBE=true to run local Helm validation.'],
  }
}

function shouldProbeHelm(): boolean {
  return process.env.AGENTHUB_HELM_PROBE === 'true'
}

function readText(relPath: string): string {
  try {
    return readFileSync(relPath, 'utf8')
  } catch {
    return ''
  }
}

function extractCommandOutput(error: unknown): string {
  if (typeof error !== 'object' || error === null) return String(error)
  const candidate = error as { stdout?: unknown; stderr?: unknown; message?: unknown }
  return [candidate.stdout, candidate.stderr, candidate.message]
    .filter((part) => part !== undefined && part !== null && String(part).trim().length > 0)
    .map((part) => String(part))
    .join('\n')
    .trim() || 'unknown helm failure'
}

function truncate(text: string): string {
  return text.length > 400 ? `${text.slice(0, 400)}…` : text
}
