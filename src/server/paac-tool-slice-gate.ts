import { getPaacToolSlice } from './paac-tool-slice'

export interface PaacToolSliceGateCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface PaacToolSliceGateSummary {
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: PaacToolSliceGateCheck[]
  evidence: string[]
}

export function summarizePaacToolSliceGate(slice = getPaacToolSlice()): PaacToolSliceGateSummary {
  const lowRiskAutoDispatch = slice.lowRiskTools.every((tool) => tool.autoDispatchEligible)
  const guardedRemainGuarded = slice.guardedTools.every((tool) => !tool.autoDispatchEligible)
  const guardedByRisk = slice.guardedTools.length > 0
  const lowRiskCoverage = slice.summary.lowRisk > 0 && slice.summary.autoDispatchEligible === slice.summary.lowRisk

  const checks: PaacToolSliceGateCheck[] = [
    {
      id: 'low-risk-autodispatch',
      title: 'Low-risk auto-dispatch',
      target: 'all low-risk tools remain auto-dispatch eligible',
      status: lowRiskAutoDispatch ? 'pass' : 'fail',
      current: lowRiskAutoDispatch ? 'All low-risk tools auto-dispatch' : 'Low-risk tools include blocked entries',
      evidence: slice.lowRiskTools.map((tool) => `${tool.name}:${tool.autoDispatchEligible ? 'auto' : 'blocked'}`),
    },
    {
      id: 'guarded-boundary',
      title: 'Guarded boundary',
      target: 'workspace, shell, publish and simulation tools stay guarded',
      status: guardedRemainGuarded ? 'pass' : 'fail',
      current: guardedRemainGuarded ? `${slice.guardedTools.length} guarded tools remain blocked` : 'At least one guarded tool is auto-dispatch eligible',
      evidence: slice.guardedTools.map((tool) => `${tool.name}:${tool.riskLevel}`),
    },
    {
      id: 'risk-split',
      title: 'Risk split',
      target: 'low-risk and guarded tool sets both exist',
      status: guardedByRisk && slice.lowRiskTools.length > 0 ? 'pass' : 'warn',
      current: guardedByRisk && slice.lowRiskTools.length > 0 ? 'Risk split is visible' : 'Risk split is incomplete',
      evidence: ['src/server/paac-tool-slice.ts', 'src/app/management/paac/page.tsx'],
    },
    {
      id: 'auto-dispatch-coverage',
      title: 'Auto-dispatch coverage',
      target: 'all low-risk tools are eligible for auto-dispatch',
      status: lowRiskCoverage ? 'pass' : 'warn',
      current: lowRiskCoverage
        ? `${slice.summary.autoDispatchEligible}/${slice.summary.lowRisk} low-risk tools eligible`
        : `${slice.summary.autoDispatchEligible}/${slice.summary.lowRisk} low-risk tools eligible`,
      evidence: ['src/server/paac-tool-slice.ts'],
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    checks,
    evidence: [
      'src/server/paac-tool-slice.ts',
      'src/server/paac-tool-slice-gate.ts',
      'src/app/api/paac/tool-slice/route.ts',
      'src/app/management/paac/page.tsx',
      'docs/paac-control-evidence.md',
    ],
  }
}

export function getPaacToolSliceGateSummary(): PaacToolSliceGateSummary {
  return summarizePaacToolSliceGate()
}
