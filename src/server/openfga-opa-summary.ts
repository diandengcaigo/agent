import { getOpenFgaOpaGateSummary } from './openfga-opa-gate'

export interface OpenFgaOpaSummary {
  localPermissionBoundaryPresent: boolean
  handoffRiskBoundaryPresent: boolean
  commandApprovalBoundaryPresent: boolean
  workspaceAllowlistPresent: boolean
  externalPolicyEnginePresent: boolean
  policyPlanReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

export function getOpenFgaOpaSummary(): OpenFgaOpaSummary {
  const gate = getOpenFgaOpaGateSummary()

  return {
    localPermissionBoundaryPresent: gate.localPermissionBoundaryPresent,
    handoffRiskBoundaryPresent: gate.handoffRiskBoundaryPresent,
    commandApprovalBoundaryPresent: gate.commandApprovalBoundaryPresent,
    workspaceAllowlistPresent: gate.workspaceAllowlistPresent,
    externalPolicyEnginePresent: gate.externalPolicyEnginePresent,
    policyPlanReady: false,
    status: 'warn',
    current: gate.externalPolicyEnginePresent
      ? 'External policy engine signals exist, but current runtime still keeps local permission boundaries as default.'
      : 'Local permission boundaries remain the default path; OpenFGA / OPA is still a future policy plan.',
    controls: [
      'Keep local permission boundaries visible in security and tool flows.',
      'Treat OpenFGA / OPA as future policy engine only.',
      'Do not mark policy engine migration complete until runtime wiring exists.',
    ],
    evidence: [
      'docs/paac-openfga-opa.md',
      'docs/paac-openfga-opa-operator.md',
      'docs/paac-openfga-opa-policy-inputs.md',
      'docs/paac-openfga-opa-policy-inputs-gate.md',
      'src/server/openfga-opa-gate.ts',
    ],
  }
}
