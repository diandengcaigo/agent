import { getObservabilitySummary, type ObservabilitySloStatus, type ObservabilitySummary } from './observability-summary'

export interface ObservabilityGateCheck {
  id: string
  title: string
  target: string
  status: ObservabilitySloStatus['status']
  current: string
  evidence: string[]
}

export interface ObservabilityGateSummary {
  platform: string
  otelConfigured: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: ObservabilityGateCheck[]
  evidence: string[]
}

export function summarizeObservabilityGate(summary: ObservabilitySummary): ObservabilityGateSummary {
  const usageSlo = findSlo(summary.slo, 'usage-coverage')
  const freshnessSlo = findSlo(summary.slo, 'audit-freshness')
  const projectFreshnessSlo = findSlo(summary.slo, 'project-freshness')
  const otelSlo = findSlo(summary.slo, 'otel-config')

  const checks: ObservabilityGateCheck[] = [
    {
      id: 'platform-health',
      title: 'Platform health',
      target: 'host platform resolves',
      status: summary.platform ? 'pass' : 'fail',
      current: summary.platform || 'unknown',
      evidence: ['GET /api/platform is the host platform source.'],
    },
    {
      id: 'db-read-path',
      title: 'Database read path',
      target: 'DB reads succeed',
      status: summary.dbHealthy ? 'pass' : 'fail',
      current: summary.dbHealthy ? 'Healthy' : 'Degraded',
      evidence: ['Agent runs and event rows can be read from the local database.'],
    },
    {
      id: 'usage-coverage',
      title: 'Usage telemetry coverage',
      target: '>= 90%',
      status: usageSlo?.status ?? 'n/a',
      current: usageSlo?.current ?? 'No usage SLO data',
      evidence: usageSlo?.evidence ?? [],
    },
    {
      id: 'audit-freshness',
      title: 'Audit freshness',
      target: '< 24h',
      status: freshnessSlo?.status ?? 'n/a',
      current: freshnessSlo?.current ?? 'No freshness data',
      evidence: freshnessSlo?.evidence ?? [],
    },
    {
      id: 'project-freshness',
      title: 'Project event freshness',
      target: '< 24h',
      status: projectFreshnessSlo?.status ?? 'n/a',
      current: projectFreshnessSlo?.current ?? 'No project freshness data',
      evidence: projectFreshnessSlo?.evidence ?? [],
    },
    {
      id: 'otel-config',
      title: 'OTel export configuration',
      target: 'configured',
      status: otelSlo?.status ?? 'n/a',
      current: otelSlo?.current ?? 'No OTel data',
      evidence: otelSlo?.evidence ?? [],
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    platform: summary.platform,
    otelConfigured: summary.otelConfigured,
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    checks,
    evidence: [
      'src/server/observability-summary.ts',
      'src/app/api/observability/summary/route.ts',
      'src/app/api/observability/gate/route.ts',
      'docs/paac-otel-slo.md',
    ],
  }
}

export async function getObservabilityGateSummary(): Promise<ObservabilityGateSummary> {
  return summarizeObservabilityGate(await getObservabilitySummary())
}

function findSlo(slos: ObservabilitySloStatus[], id: string): ObservabilitySloStatus | undefined {
  return slos.find((slo) => slo.id === id)
}
