import { getSpireGateSummary } from './spire-gate'

export interface SpireSummary {
  localIdentityBoundaryPresent: boolean
  tenantReleaseIdentityPresent: boolean
  workloadIdentityControllerPresent: boolean
  mtlsBindingPlanDefined: boolean
  workloadIdentityPlanReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

export function getSpireSummary(): SpireSummary {
  const gate = getSpireGateSummary()

  return {
    localIdentityBoundaryPresent: gate.localIdentityBoundaryPresent,
    tenantReleaseIdentityPresent: gate.tenantReleaseIdentityPresent,
    workloadIdentityControllerPresent: gate.workloadIdentityControllerPresent,
    mtlsBindingPlanDefined: gate.mtlsBindingPlanDefined,
    workloadIdentityPlanReady: false,
    status: 'warn',
    current: gate.workloadIdentityControllerPresent
      ? 'SPIRE runtime signals exist, but current runtime still keeps local identity boundaries as default.'
      : 'Local identity boundaries remain the default path; SPIRE is still a future workload identity plan.',
    controls: [
      'Keep local identity boundaries visible in tenant and release flows.',
      'Treat SPIRE as future workload identity only.',
      'Do not mark workload identity migration complete until runtime wiring exists.',
    ],
    evidence: [
      'docs/paac-spire.md',
      'docs/paac-spire-operator.md',
      'docs/paac-spire-gate.md',
      'src/server/spire-gate.ts',
    ],
  }
}
