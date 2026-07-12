import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'

export type HelmChartGateCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export type HelmChartGateSummary = {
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

export type HelmChartDeploySummary = {
  chartScaffoldReady: boolean
  renderPathReady: boolean
  deployPathReady: boolean
  releaseFlowReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: Array<{
    id: string
    title: string
    target: string
    status: 'pass' | 'warn' | 'fail' | 'n/a'
    current: string
    evidence: string[]
  }>
}

type HelmCommandResult = {
  ok: boolean
  command: string
  stdout: string
  stderr: string
}

type HelmCommandRunner = (args: string[]) => HelmCommandResult

const HELM_CHART_NAME = 'agenthub'
const HELM_CHART_ROOT = path.join(process.cwd(), 'charts', HELM_CHART_NAME)
const HELM_CHART_CLI_PATH = path.posix.join('charts', HELM_CHART_NAME)
const HELM_CHART_FILES = ['Chart.yaml', 'values.yaml', 'templates/_helpers.tpl', 'templates/deployment.yaml', 'templates/service.yaml']

function toSingleLine(value: string) {
  return value.replaceAll(/\s+/g, ' ').trim()
}

function trimEvidence(value: string) {
  const text = toSingleLine(value)
  return text.length > 220 ? `${text.slice(0, 217)}...` : text
}

function executeHelmCommand(args: string[]): HelmCommandResult {
  const command = `helm ${args.join(' ')}`
  const result = spawnSync('helm', args, {
    cwd: process.cwd(),
    encoding: 'utf8',
    windowsHide: true,
  })

  const stdout = typeof result.stdout === 'string' ? result.stdout : ''
  const stderr = typeof result.stderr === 'string' ? result.stderr : ''

  return {
    ok: result.status === 0,
    command,
    stdout,
    stderr,
  }
}

function commandEvidence(result: HelmCommandResult) {
  const message = result.ok ? result.stdout || result.command : result.stderr || result.stdout || result.command
  return trimEvidence(message)
}

function checkFile(pathSegments: string[]) {
  return existsSync(path.join(HELM_CHART_ROOT, ...pathSegments))
}

function fileEvidence(...pathSegments: string[]) {
  return path.posix.join('charts', HELM_CHART_NAME, ...pathSegments)
}

function allChartFilesPresent() {
  return HELM_CHART_FILES.every((relativePath) => existsSync(path.join(HELM_CHART_ROOT, relativePath)))
}

export function buildHelmChartGateSummary(runHelmCommand: HelmCommandRunner = executeHelmCommand): HelmChartGateSummary {
  const chartScaffoldReady = checkFile(['Chart.yaml']) && checkFile(['values.yaml'])
  const templateScaffoldReady = allChartFilesPresent()
  const helmVersion = runHelmCommand(['version', '--short'])
  const render = runHelmCommand(['template', HELM_CHART_NAME, HELM_CHART_CLI_PATH])
  const deploy = runHelmCommand(['install', '--dry-run=client', '--debug', HELM_CHART_NAME, HELM_CHART_CLI_PATH])

  const checks: HelmChartGateCheck[] = [
    {
      id: 'chart-scaffold',
      title: 'Chart scaffold',
      target: 'charts/agenthub/Chart.yaml and charts/agenthub/values.yaml exist',
      status: chartScaffoldReady ? 'pass' : 'fail',
      current: chartScaffoldReady ? 'Chart scaffold is present.' : 'Chart scaffold is missing.',
      evidence: [fileEvidence('Chart.yaml'), fileEvidence('values.yaml')],
    },
    {
      id: 'template-scaffold',
      title: 'Template scaffold',
      target: 'charts/agenthub/templates contains the deployment and service templates',
      status: templateScaffoldReady ? 'pass' : 'fail',
      current: templateScaffoldReady ? 'Template files are present.' : 'Template files are missing.',
      evidence: HELM_CHART_FILES.filter((relativePath) => relativePath.startsWith('templates/')).map((relativePath) =>
        fileEvidence(relativePath),
      ),
    },
    {
      id: 'helm-cli',
      title: 'Helm CLI',
      target: 'helm is available on PATH',
      status: helmVersion.ok ? 'pass' : 'fail',
      current: helmVersion.ok ? 'helm is available locally.' : 'helm is not available locally.',
      evidence: [commandEvidence(helmVersion)],
    },
    {
      id: 'render-path',
      title: 'Render path',
      target: 'helm template agenthub charts/agenthub succeeds',
      status: render.ok ? 'pass' : 'fail',
      current: render.ok ? 'Chart renders locally.' : 'Chart render failed.',
      evidence: [commandEvidence(render)],
    },
    {
      id: 'deploy-path',
      title: 'Deploy path',
      target: 'helm install --dry-run=client --debug agenthub charts/agenthub succeeds',
      status: deploy.ok ? 'pass' : 'fail',
      current: deploy.ok ? 'Dry-run install succeeds locally.' : 'Dry-run install failed.',
      evidence: [commandEvidence(deploy)],
    },
  ]

  const totalSignals = checks.length
  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    chartScaffoldReady,
    templateScaffoldReady,
    helmCliReady: helmVersion.ok,
    renderPathReady: render.ok,
    deployPathReady: deploy.ok,
    totalSignals,
    passedSignals,
    failedSignals,
    checks,
    evidence: [
      fileEvidence('Chart.yaml'),
      fileEvidence('values.yaml'),
      commandEvidence(helmVersion),
      commandEvidence(render),
      commandEvidence(deploy),
    ],
  }
}

export function buildHelmChartDeploySummary(runHelmCommand: HelmCommandRunner = executeHelmCommand): HelmChartDeploySummary {
  const gate = buildHelmChartGateSummary(runHelmCommand)
  const releaseFlowReady = gate.chartScaffoldReady && gate.helmCliReady && gate.renderPathReady && gate.deployPathReady
  const status: HelmChartDeploySummary['status'] = !gate.chartScaffoldReady
    ? 'fail'
    : releaseFlowReady
      ? 'pass'
      : 'warn'

  return {
    chartScaffoldReady: gate.chartScaffoldReady,
    renderPathReady: gate.renderPathReady,
    deployPathReady: gate.deployPathReady,
    releaseFlowReady,
    status,
    current: releaseFlowReady
      ? 'Helm chart packaging boundary is sealed.'
      : gate.chartScaffoldReady
        ? 'Helm chart boundary exists, but one or more local checks still need attention.'
        : 'Helm chart scaffold is still missing.',
    controls: [
      'helm lint charts/agenthub',
      'helm template agenthub charts/agenthub',
      'helm install --dry-run=client --debug agenthub charts/agenthub',
    ],
    evidence: gate.evidence,
    checks: gate.checks.map((check) => ({
      id: check.id,
      title: check.title,
      target: check.target,
      status: check.status,
      current: check.current,
      evidence: check.evidence,
    })),
  }
}
