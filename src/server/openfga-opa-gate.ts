import { existsSync } from 'node:fs'
import { readFileSync } from 'node:fs'

export interface OpenFgaOpaGateCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface OpenFgaOpaGateSummary {
  localPermissionBoundaryPresent: boolean
  handoffRiskBoundaryPresent: boolean
  commandApprovalBoundaryPresent: boolean
  workspaceAllowlistPresent: boolean
  externalPolicyEnginePresent: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: OpenFgaOpaGateCheck[]
  evidence: string[]
}

export function summarizeOpenFgaOpaGate(
  permissionIsolationText = readText('docs/security/agent-permission-isolation.md'),
  securitySuiteText = readText('src/server/security-suite.ts'),
  tenantIsolationText = readText('src/server/tenant-isolation-suite.ts'),
  toolSliceText = readText('src/server/paac-tool-slice.ts'),
  boundaryText = readText('docs/paac-openfga-opa.md'),
  policyInputsText = readText('docs/paac-openfga-opa-policy-inputs.md'),
): OpenFgaOpaGateSummary {
  const localPermissionBoundaryPresent = existsSync('docs/security/agent-permission-isolation.md') && permissionIsolationText.length > 0
  const handoffRiskBoundaryPresent = /handoff|risk/i.test(securitySuiteText) || /handoff/i.test(boundaryText)
  const commandApprovalBoundaryPresent = /command approval|approval/i.test(securitySuiteText) || /approval/i.test(boundaryText)
  const workspaceAllowlistPresent = /workspace allowlist|allowlist/i.test(tenantIsolationText) || /workspace/i.test(toolSliceText)
  const externalPolicyEnginePresent =
    existsSync('src/server/openfga.ts') ||
    existsSync('src/server/opa.ts') ||
    existsSync('src/app/api/openfga') ||
    existsSync('src/app/api/opa')

  const checks: OpenFgaOpaGateCheck[] = [
    {
      id: 'local-permission-boundary',
      title: 'Local permission boundary',
      target: 'Local permission boundary should remain visible while policy engine is absent.',
      status: localPermissionBoundaryPresent ? 'pass' : 'fail',
      current: localPermissionBoundaryPresent ? 'local permission boundary present' : 'local permission boundary missing',
      evidence: ['docs/security/agent-permission-isolation.md'],
    },
    {
      id: 'handoff-risk',
      title: 'Handoff risk boundary',
      target: 'Handoff risk boundary should remain checkable.',
      status: handoffRiskBoundaryPresent ? 'pass' : 'warn',
      current: handoffRiskBoundaryPresent ? 'handoff risk boundary present' : 'handoff risk boundary not detected',
      evidence: ['src/server/security-suite.ts', 'docs/paac-openfga-opa.md'],
    },
    {
      id: 'command-approval',
      title: 'Command approval boundary',
      target: 'Command approval boundary should remain checkable.',
      status: commandApprovalBoundaryPresent ? 'pass' : 'warn',
      current: commandApprovalBoundaryPresent ? 'command approval boundary present' : 'command approval boundary not detected',
      evidence: ['src/server/security-suite.ts', 'docs/paac-openfga-opa.md'],
    },
    {
      id: 'workspace-allowlist',
      title: 'Workspace allowlist',
      target: 'Workspace allowlist boundary should remain checkable.',
      status: workspaceAllowlistPresent ? 'pass' : 'warn',
      current: workspaceAllowlistPresent ? 'workspace allowlist boundary present' : 'workspace allowlist boundary not detected',
      evidence: ['src/server/tenant-isolation-suite.ts', 'src/server/paac-tool-slice.ts'],
    },
    {
      id: 'external-policy-engine',
      title: 'External policy engine',
      target: 'OpenFGA / OPA runtime should be present before migration can be marked complete.',
      status: externalPolicyEnginePresent ? 'pass' : 'warn',
      current: externalPolicyEnginePresent ? 'external policy engine detected' : 'external policy engine not detected',
      evidence: ['docs/paac-openfga-opa-policy-inputs.md', 'docs/paac-openfga-opa.md'],
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    localPermissionBoundaryPresent,
    handoffRiskBoundaryPresent,
    commandApprovalBoundaryPresent,
    workspaceAllowlistPresent,
    externalPolicyEnginePresent,
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    checks,
    evidence: [
      'docs/security/agent-permission-isolation.md',
      'src/server/security-suite.ts',
      'src/server/tenant-isolation-suite.ts',
      'src/server/paac-tool-slice.ts',
      'docs/paac-openfga-opa.md',
      'docs/paac-openfga-opa-policy-inputs.md',
    ],
  }
}

export function getOpenFgaOpaGateSummary(): OpenFgaOpaGateSummary {
  return summarizeOpenFgaOpaGate()
}

function readText(relPath: string): string {
  try {
    return readFileSync(relPath, 'utf8')
  } catch {
    return ''
  }
}
