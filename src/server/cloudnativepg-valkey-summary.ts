import { getCloudNativePGValkeyGateSummary } from './cloudnativepg-valkey-gate'

export interface CloudNativePGValkeySummary {
  sqliteFirst: boolean
  cloudNativePgControllerPresent: boolean
  valkeyDependencyPresent: boolean
  clusterHaPlanDefined: boolean
  clusterReadinessReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

export function getCloudNativePGValkeySummary(): CloudNativePGValkeySummary {
  const gate = getCloudNativePGValkeyGateSummary()

  return {
    sqliteFirst: gate.sqliteFirst,
    cloudNativePgControllerPresent: gate.cloudNativePgControllerPresent,
    valkeyDependencyPresent: gate.valkeyDependencyPresent,
    clusterHaPlanDefined: gate.clusterHaPlanDefined,
    clusterReadinessReady: false,
    status: gate.clusterHaPlanDefined ? 'warn' : 'fail',
    current: gate.clusterHaPlanDefined
      ? 'CloudNativePG / Valkey remains a future cluster plan; current runtime stays SQLite first.'
      : 'CloudNativePG / Valkey plan is incomplete.',
    controls: [
      'Keep SQLite first as the default runtime.',
      'Treat CloudNativePG / Valkey as future HA and cache expansion only.',
      'Do not confuse local token / summary metrics with external cluster evidence.',
    ],
    evidence: [
      'docs/paac-cloudnativepg-valkey.md',
      'docs/paac-cloudnativepg-valkey-operator.md',
      'docs/paac-cloudnativepg-valkey-gate.md',
      'src/server/cloudnativepg-valkey-gate.ts',
    ],
  }
}
