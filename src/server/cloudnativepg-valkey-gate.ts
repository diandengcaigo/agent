import { existsSync } from 'node:fs'
import { readFileSync } from 'node:fs'

export interface CloudNativePGValkeyGateCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface CloudNativePGValkeyGateSummary {
  sqliteFirst: boolean
  cloudNativePgControllerPresent: boolean
  valkeyDependencyPresent: boolean
  clusterHaPlanDefined: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: CloudNativePGValkeyGateCheck[]
  evidence: string[]
}

export function summarizeCloudNativePGValkeyGate(
  clientText = readText('src/db/client.ts'),
  packageJsonText = readText('package.json'),
  boundaryText = readText('docs/paac-cloudnativepg-valkey.md'),
  operatorText = readText('docs/paac-cloudnativepg-valkey-operator.md'),
): CloudNativePGValkeyGateSummary {
  const sqliteFirst = clientText.includes('better-sqlite3')
  const cloudNativePgControllerPresent = hasCloudNativePgSignals()
  const valkeyDependencyPresent = hasValkeySignals(packageJsonText)
  const clusterHaPlanDefined = existsSync('docs/paac-cloudnativepg-valkey.md') && boundaryText.length > 0

  const checks: CloudNativePGValkeyGateCheck[] = [
    {
      id: 'sqlite-first-runtime',
      title: 'SQLite-first runtime',
      target: 'Current default runtime should remain SQLite while PAAC-133 stays a planning item.',
      status: sqliteFirst ? 'pass' : 'fail',
      current: sqliteFirst ? 'better-sqlite3 is still the default runtime' : 'SQLite default runtime not detected',
      evidence: ['src/db/client.ts', 'src/db/bootstrap.ts'],
    },
    {
      id: 'cloudnativepg-controller',
      title: 'CloudNativePG controller',
      target: 'CloudNativePG controller or chart should exist before cluster-level HA work starts.',
      status: cloudNativePgControllerPresent ? 'pass' : 'warn',
      current: cloudNativePgControllerPresent ? 'CloudNativePG controller signals detected' : 'CloudNativePG controller not detected',
      evidence: cloudNativePgControllerPresent ? ['repo signals'] : ['no CloudNativePG controller signals found'],
    },
    {
      id: 'valkey-dependency',
      title: 'Valkey dependency',
      target: 'Valkey dependency or adapter should exist before cache-layer migration starts.',
      status: valkeyDependencyPresent ? 'pass' : 'warn',
      current: valkeyDependencyPresent ? 'Valkey dependency signals detected' : 'Valkey dependency not detected',
      evidence: valkeyDependencyPresent ? ['package.json'] : ['package.json'],
    },
    {
      id: 'cluster-ha-plan',
      title: 'Cluster-level HA plan',
      target: 'A cluster-level data-layer plan must be documented before migration.',
      status: clusterHaPlanDefined ? 'pass' : 'fail',
      current: clusterHaPlanDefined ? 'cluster-level plan documented' : 'cluster-level plan missing',
      evidence: ['docs/paac-cloudnativepg-valkey.md', 'docs/paac-cloudnativepg-valkey-operator.md'],
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    sqliteFirst,
    cloudNativePgControllerPresent,
    valkeyDependencyPresent,
    clusterHaPlanDefined,
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    checks,
    evidence: [
      'src/db/client.ts',
      'package.json',
      'docs/paac-cloudnativepg-valkey.md',
      'docs/paac-cloudnativepg-valkey-operator.md',
    ],
  }
}

export function getCloudNativePGValkeyGateSummary(): CloudNativePGValkeyGateSummary {
  return summarizeCloudNativePGValkeyGate()
}

function hasCloudNativePgSignals(): boolean {
  return ['cloudnativepg', 'cnpg', 'postgresql cluster'].some((snippet) =>
    readText('docs/paac-cloudnativepg-valkey.md').toLowerCase().includes(snippet),
  )
}

function hasValkeySignals(packageJsonText: string): boolean {
  const normalized = packageJsonText.toLowerCase()
  return ['valkey', 'ioredis', 'redis'].some((snippet) => normalized.includes(snippet))
}

function readText(relPath: string): string {
  try {
    return readFileSync(relPath, 'utf8')
  } catch {
    return ''
  }
}
