import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export type PaacK8sRolloutExpansionStatus = 'pass' | 'warn' | 'fail'

export interface PaacK8sRolloutExpansionCheck {
  id: string
  title: string
  target: string
  status: PaacK8sRolloutExpansionStatus
  current: string
  evidence: string[]
}

export interface PaacK8sRolloutExpansionSummary {
  helmSignals: number
  gitopsSignals: number
  dataLayerSignals: number
  rolloutResourceSignals: number
  totalChecks: number
  passedChecks: number
  warnedChecks: number
  failedChecks: number
  checks: PaacK8sRolloutExpansionCheck[]
  current: string
  controls: string[]
  evidence: string[]
}

interface PaacK8sRolloutExpansionSnapshot {
  helmSignals: string[]
  gitopsSignals: string[]
  dataLayerSignals: string[]
  rolloutResourceSignals: string[]
}

const SOURCE_FILES = {
  helmBoundary: 'docs/paac-helm-chart.md',
  helmGate: 'docs/paac-helm-chart-gate.md',
  helmOperator: 'docs/paac-helm-chart-operator.md',
  helmChart: 'charts/agenthub/Chart.yaml',
  helmValues: 'charts/agenthub/values.yaml',
  gitopsBoundary: 'docs/paac-gitops-rollouts.md',
  gitopsGate: 'docs/paac-gitops-rollouts-gate.md',
  gitopsEvidence: 'docs/paac-gitops-rollouts-evidence.md',
  gitopsOperator: 'docs/paac-gitops-rollouts-operator.md',
  gitopsSummary: 'src/server/gitops-rollouts-summary.ts',
  gitopsGateService: 'src/server/gitops-rollouts-gate.ts',
  dataBoundary: 'docs/paac-cloudnativepg-valkey.md',
  dataGate: 'docs/paac-cloudnativepg-valkey-gate.md',
  dataOperator: 'docs/paac-cloudnativepg-valkey-operator.md',
  dataSummary: 'src/server/cloudnativepg-valkey-summary.ts',
  dataGateService: 'src/server/cloudnativepg-valkey-gate.ts',
  bootstrapGate: 'docs/paac-postgresql-bootstrap-gate.md',
  bootstrapAdr: 'docs/paac-postgresql-bootstrap-adr.md',
  bootstrapOperator: 'docs/paac-postgresql-bootstrap-operator.md',
}

export async function getPaacK8sRolloutExpansionSummary(): Promise<PaacK8sRolloutExpansionSummary> {
  return summarizePaacK8sRolloutExpansion(readSnapshot())
}

export function summarizePaacK8sRolloutExpansion(
  snapshot: PaacK8sRolloutExpansionSnapshot,
): PaacK8sRolloutExpansionSummary {
  const checks: PaacK8sRolloutExpansionCheck[] = [
    {
      id: 'helm-chart',
      title: 'Helm chart scaffold is present',
      target: 'Helm chart boundary, gate, operator, chart, and values are visible',
      status: snapshot.helmSignals.length >= 5 ? 'pass' : 'fail',
      current: `${snapshot.helmSignals.length} helm signals found`,
      evidence: snapshot.helmSignals,
    },
    {
      id: 'gitops-rollout',
      title: 'GitOps / rollout boundary is documented',
      target: 'GitOps boundary, gate, evidence, and operator docs stay explicit about future-state rollout',
      status: snapshot.gitopsSignals.length >= 5 ? 'pass' : 'warn',
      current: `${snapshot.gitopsSignals.length} gitops signals found`,
      evidence: snapshot.gitopsSignals,
    },
    {
      id: 'data-layer',
      title: 'CloudNativePG / Valkey expansion is documented',
      target: 'Data-layer and cache-layer expansion boundary is still explicit',
      status: snapshot.dataLayerSignals.length >= 5 ? 'pass' : 'warn',
      current: `${snapshot.dataLayerSignals.length} data-layer signals found`,
      evidence: snapshot.dataLayerSignals,
    },
    {
      id: 'rollout-resources',
      title: 'Rollout resources and bootstrap boundary are visible',
      target: 'Bootstrap ADR, gate, operator, and scaffold files are available for future rollout trials',
      status: snapshot.rolloutResourceSignals.length >= 5 ? 'pass' : 'warn',
      current: `${snapshot.rolloutResourceSignals.length} rollout resource signals found`,
      evidence: snapshot.rolloutResourceSignals,
    },
  ]

  const passedChecks = checks.filter((check) => check.status === 'pass').length
  const warnedChecks = checks.filter((check) => check.status === 'warn').length
  const failedChecks = checks.filter((check) => check.status === 'fail').length

  return {
    helmSignals: snapshot.helmSignals.length,
    gitopsSignals: snapshot.gitopsSignals.length,
    dataLayerSignals: snapshot.dataLayerSignals.length,
    rolloutResourceSignals: snapshot.rolloutResourceSignals.length,
    totalChecks: checks.length,
    passedChecks,
    warnedChecks,
    failedChecks,
    checks,
    current:
      failedChecks > 0
        ? 'K8s / rollout expansion is incomplete because some scaffold or boundary signals are missing.'
        : 'K8s / rollout expansion is tracked as a future-state line with explicit boundary and scaffold signals.',
    controls: [
      'Keep SQLite first and the local release gate as the current runtime baseline.',
      'Treat Helm, GitOps, and CloudNativePG / Valkey as future rollout expansion only.',
      'Do not mark rollout complete until controller, data-layer, and bootstrap evidence exists.',
    ],
    evidence: [
      'docs/paac-helm-chart.md',
      'docs/paac-helm-chart-gate.md',
      'docs/paac-helm-chart-operator.md',
      'docs/paac-gitops-rollouts.md',
      'docs/paac-gitops-rollouts-gate.md',
      'docs/paac-gitops-rollouts-evidence.md',
      'docs/paac-gitops-rollouts-operator.md',
      'docs/paac-cloudnativepg-valkey.md',
      'docs/paac-cloudnativepg-valkey-gate.md',
      'docs/paac-cloudnativepg-valkey-operator.md',
      'docs/paac-postgresql-bootstrap-gate.md',
      'docs/paac-postgresql-bootstrap-adr.md',
      'docs/paac-postgresql-bootstrap-operator.md',
    ],
  }
}

function readSnapshot(): PaacK8sRolloutExpansionSnapshot {
  return {
    helmSignals: [
      hasText(readText(SOURCE_FILES.helmBoundary), ['Helm chart']) ? 'docs/paac-helm-chart.md: helm boundary' : null,
      hasText(readText(SOURCE_FILES.helmGate), ['Helm chart']) ? 'docs/paac-helm-chart-gate.md: helm gate' : null,
      hasText(readText(SOURCE_FILES.helmOperator), ['Helm chart']) ? 'docs/paac-helm-chart-operator.md: helm operator' : null,
      existsSync(abs(SOURCE_FILES.helmChart)) ? 'charts/agenthub/Chart.yaml: chart scaffold' : null,
      existsSync(abs(SOURCE_FILES.helmValues)) ? 'charts/agenthub/values.yaml: chart values' : null,
    ].filter((signal): signal is string => Boolean(signal)),
    gitopsSignals: [
      hasText(readText(SOURCE_FILES.gitopsBoundary), ['GitOps', 'Argo Rollouts']) ? 'docs/paac-gitops-rollouts.md: boundary' : null,
      hasText(readText(SOURCE_FILES.gitopsGate), ['GitOps', 'Argo Rollouts']) ? 'docs/paac-gitops-rollouts-gate.md: gate' : null,
      hasText(readText(SOURCE_FILES.gitopsEvidence), ['GitOps', 'Argo Rollouts']) ? 'docs/paac-gitops-rollouts-evidence.md: evidence' : null,
      hasText(readText(SOURCE_FILES.gitopsOperator), ['GitOps', 'Argo Rollouts']) ? 'docs/paac-gitops-rollouts-operator.md: operator' : null,
      existsSync(abs(SOURCE_FILES.gitopsSummary)) ? 'src/server/gitops-rollouts-summary.ts: summary' : null,
      existsSync(abs(SOURCE_FILES.gitopsGateService)) ? 'src/server/gitops-rollouts-gate.ts: gate service' : null,
    ].filter((signal): signal is string => Boolean(signal)),
    dataLayerSignals: [
      hasText(readText(SOURCE_FILES.dataBoundary), ['CloudNativePG', 'Valkey']) ? 'docs/paac-cloudnativepg-valkey.md: boundary' : null,
      hasText(readText(SOURCE_FILES.dataGate), ['CloudNativePG', 'Valkey']) ? 'docs/paac-cloudnativepg-valkey-gate.md: gate' : null,
      hasText(readText(SOURCE_FILES.dataOperator), ['CloudNativePG', 'Valkey']) ? 'docs/paac-cloudnativepg-valkey-operator.md: operator' : null,
      existsSync(abs(SOURCE_FILES.dataSummary)) ? 'src/server/cloudnativepg-valkey-summary.ts: summary' : null,
      existsSync(abs(SOURCE_FILES.dataGateService)) ? 'src/server/cloudnativepg-valkey-gate.ts: gate service' : null,
    ].filter((signal): signal is string => Boolean(signal)),
    rolloutResourceSignals: [
      hasText(readText(SOURCE_FILES.bootstrapGate), ['PostgreSQL bootstrap']) ? 'docs/paac-postgresql-bootstrap-gate.md: bootstrap gate' : null,
      hasText(readText(SOURCE_FILES.bootstrapAdr), ['SQLite-first']) ? 'docs/paac-postgresql-bootstrap-adr.md: bootstrap ADR' : null,
      hasText(readText(SOURCE_FILES.bootstrapOperator), ['SQLite-first']) ? 'docs/paac-postgresql-bootstrap-operator.md: bootstrap operator' : null,
      existsSync(abs('charts/agenthub')) ? 'charts/agenthub: rollout scaffold' : null,
      existsSync(abs('docs/paac-freeze-baseline.md')) ? 'docs/paac-freeze-baseline.md: freeze baseline' : null,
    ].filter((signal): signal is string => Boolean(signal)),
  }
}

function readText(relPath: string): string {
  try {
    return readFileSync(abs(relPath), 'utf8')
  } catch {
    return ''
  }
}

function abs(relPath: string): string {
  return join(process.cwd(), relPath)
}

function hasText(text: string, snippets: string[]): boolean {
  const normalizedText = text.toLowerCase()
  return snippets.every((snippet) => normalizedText.includes(snippet.toLowerCase()))
}
