import { existsSync } from 'node:fs'
import { readFileSync } from 'node:fs'

export interface SpireGateCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface SpireGateSummary {
  localIdentityBoundaryPresent: boolean
  tenantReleaseIdentityPresent: boolean
  workloadIdentityControllerPresent: boolean
  mtlsBindingPlanDefined: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: SpireGateCheck[]
  evidence: string[]
}

export function summarizeSpireGate(
  tenantContextText = readText('docs/paac-tenant-context.md'),
  tenantIsolationText = readText('docs/paac-tenant-isolation-suite.md'),
  releaseRunText = readText('docs/paac-agent-release-run.md'),
  boundaryText = readText('docs/paac-spire.md'),
): SpireGateSummary {
  const localIdentityBoundaryPresent =
    existsSync('docs/paac-tenant-context.md') && existsSync('docs/paac-tenant-isolation-suite.md')
  const tenantReleaseIdentityPresent =
    /tenant identity|release identity|agent identity/i.test(tenantContextText) ||
    /tenant|release/i.test(releaseRunText)
  const workloadIdentityControllerPresent =
    existsSync('src/app/api/spire') || existsSync('src/server/spire.ts') || existsSync('src/server/spiffe.ts')
  const mtlsBindingPlanDefined = existsSync('docs/paac-spire.md') && boundaryText.length > 0

  const checks: SpireGateCheck[] = [
    {
      id: 'local-identity-boundary',
      title: 'Local identity boundary',
      target: 'Local identity boundary should remain visible while SPIRE is absent.',
      status: localIdentityBoundaryPresent ? 'pass' : 'fail',
      current: localIdentityBoundaryPresent ? 'local identity boundary present' : 'local identity boundary missing',
      evidence: ['docs/paac-tenant-context.md', 'docs/paac-tenant-isolation-suite.md'],
    },
    {
      id: 'tenant-release-identity',
      title: 'Tenant / release identity',
      target: 'Tenant and release identity boundaries should remain checkable.',
      status: tenantReleaseIdentityPresent ? 'pass' : 'warn',
      current: tenantReleaseIdentityPresent ? 'tenant / release identity present' : 'tenant / release identity not detected',
      evidence: ['docs/paac-tenant-context.md', 'docs/paac-agent-release-run.md'],
    },
    {
      id: 'workload-identity-controller',
      title: 'Workload identity controller',
      target: 'SPIRE runtime should exist before migration can be marked complete.',
      status: workloadIdentityControllerPresent ? 'pass' : 'warn',
      current: workloadIdentityControllerPresent ? 'SPIRE runtime detected' : 'SPIRE runtime not detected',
      evidence: ['docs/paac-spire.md'],
    },
    {
      id: 'mtls-binding-plan',
      title: 'mTLS binding plan',
      target: 'Workload identity migration plan should be documented.',
      status: mtlsBindingPlanDefined ? 'pass' : 'fail',
      current: mtlsBindingPlanDefined ? 'mTLS binding plan documented' : 'mTLS binding plan missing',
      evidence: ['docs/paac-spire.md'],
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    localIdentityBoundaryPresent,
    tenantReleaseIdentityPresent,
    workloadIdentityControllerPresent,
    mtlsBindingPlanDefined,
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    checks,
    evidence: [
      'docs/paac-tenant-context.md',
      'docs/paac-tenant-isolation-suite.md',
      'docs/paac-agent-release-run.md',
      'docs/paac-spire.md',
      'docs/paac-spire-operator.md',
    ],
  }
}

export function getSpireGateSummary(): SpireGateSummary {
  return summarizeSpireGate()
}

function readText(relPath: string): string {
  try {
    return readFileSync(relPath, 'utf8')
  } catch {
    return ''
  }
}
