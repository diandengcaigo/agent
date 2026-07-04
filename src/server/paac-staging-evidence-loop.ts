import { existsSync } from 'node:fs'
import path from 'node:path'

import type { PaacEnterpriseAcceptanceProfile } from '@/server/paac-enterprise-acceptance'
import { runPaacQualificationService, type PaacQualificationServiceRun } from '@/server/paac-qualification-service'
import { getProviderSmokeMatrixSummary, type ProviderSmokeMatrixSummary } from '@/server/provider-smoke-matrix'

export interface PaacStagingEvidenceLoopPlan {
  projectId: string
  releaseId: string
  deploymentProfile: PaacEnterpriseAcceptanceProfile
  stagingUrl?: string
  buildId?: string
}

export type PaacStagingEvidenceLoopStatus = 'pass' | 'warn' | 'fail'

export interface PaacStagingEvidenceLoopCheck {
  id: string
  title: string
  domain: string
  passed: boolean
  evidence: string[]
  blockers: string[]
}

export interface PaacStagingEvidenceLoopRun {
  id: string
  projectId: string
  projectName: string
  releaseId: string
  deploymentProfile: PaacEnterpriseAcceptanceProfile
  stagingUrl?: string
  buildId?: string
  readyToExecute: boolean
  status: PaacStagingEvidenceLoopStatus
  current: string
  summary: string
  generatedAt: number
  checks: PaacStagingEvidenceLoopCheck[]
  recordTemplate: string[]
  evidenceBundle: string[]
  qualificationRun: PaacQualificationServiceRun
  providerSmokeMatrix: ProviderSmokeMatrixSummary
}

export async function runPaacStagingEvidenceLoop(
  plan: PaacStagingEvidenceLoopPlan,
  options: { env?: Record<string, string | undefined>; workspaceRoot?: string } = {},
): Promise<PaacStagingEvidenceLoopRun> {
  const qualificationRun = await runPaacQualificationService(
    {
      projectId: plan.projectId,
      releaseId: plan.releaseId,
      deploymentProfile: plan.deploymentProfile,
    },
    options,
  )
  const providerSmokeMatrix = getProviderSmokeMatrixSummary(options.env ?? process.env)
  return summarizePaacStagingEvidenceLoop({
    plan,
    qualificationRun,
    providerSmokeMatrix,
    workspaceRoot: options.workspaceRoot ?? process.cwd(),
  })
}

export function summarizePaacStagingEvidenceLoop(args: {
  plan: PaacStagingEvidenceLoopPlan
  qualificationRun: PaacQualificationServiceRun
  providerSmokeMatrix: ProviderSmokeMatrixSummary
  workspaceRoot: string
}): PaacStagingEvidenceLoopRun {
  const evidenceBundle = buildEvidenceBundle(args.qualificationRun, args.providerSmokeMatrix, args.workspaceRoot)
  const checks = buildChecks(args.plan, args.qualificationRun, args.providerSmokeMatrix, evidenceBundle, args.workspaceRoot)
  const readyToExecute = checks.every((check) => check.passed)
  const hasWarnings = args.providerSmokeMatrix.rows.some((row) => row.coverageStatus === 'warn')
  const status: PaacStagingEvidenceLoopStatus = readyToExecute
    ? hasWarnings
      ? 'warn'
      : 'pass'
    : checks.some((check) => !check.passed && check.id === 'qualification')
      ? 'fail'
      : 'warn'
  const failing = checks.filter((check) => !check.passed)

  return {
    id: `${args.plan.releaseId}:${args.plan.projectId}:staging-evidence`,
    projectId: args.plan.projectId,
    projectName: args.qualificationRun.projectName,
    releaseId: args.plan.releaseId,
    deploymentProfile: args.plan.deploymentProfile,
    stagingUrl: args.plan.stagingUrl,
    buildId: args.plan.buildId,
    readyToExecute,
    status,
    current: readyToExecute
      ? hasWarnings
        ? `Staging evidence loop is ready for ${args.qualificationRun.projectName}, with tracked provider smoke expansion lanes.`
        : `Staging evidence loop is ready for ${args.qualificationRun.projectName}.`
      : `Staging evidence loop is not ready for ${args.qualificationRun.projectName}: ${failing
          .map((check) => check.title)
          .join('; ')}`,
    summary: readyToExecute
      ? `PAAC staging evidence loop is ready for ${args.qualificationRun.projectName}.`
      : `PAAC staging evidence loop is blocked for ${args.qualificationRun.projectName}: ${failing
          .map((check) => check.title)
          .join('; ')}`,
    generatedAt: Date.now(),
    checks,
    recordTemplate: [
      'stagingUrl',
      'releaseId',
      'buildId',
      'deploymentProfile',
      'runner',
      'overall',
      'blockers',
      'evidenceLinks',
    ],
    evidenceBundle,
    qualificationRun: args.qualificationRun,
    providerSmokeMatrix: args.providerSmokeMatrix,
  }
}

function buildChecks(
  plan: PaacStagingEvidenceLoopPlan,
  qualificationRun: PaacQualificationServiceRun,
  providerSmokeMatrix: ProviderSmokeMatrixSummary,
  evidenceBundle: string[],
  workspaceRoot: string,
): PaacStagingEvidenceLoopCheck[] {
  return [
    {
      id: 'qualification',
      title: 'Qualification service passed',
      domain: 'qualification',
      passed: qualificationRun.qualified,
      evidence: [qualificationRun.summary, ...qualificationRun.evidenceBundle],
      blockers: qualificationRun.checks.flatMap((check) => (check.passed ? [] : check.blockers)),
    },
    {
      id: 'staging-target',
      title: 'External staging target is supplied',
      domain: 'target',
      passed: Boolean(plan.stagingUrl?.trim()),
      evidence: plan.stagingUrl ? [plan.stagingUrl] : ['No staging URL supplied.'],
      blockers: plan.stagingUrl?.trim()
        ? []
        : ['Provide a staging URL before treating the evidence loop as executable.'],
    },
    {
      id: 'staging-runbooks',
      title: 'Staging runbooks and checklist exist',
      domain: 'evidence',
      passed:
        existsSync(path.join(workspaceRoot, 'docs', 'runbooks', 'paac-e3-staging-acceptance.md')) &&
        existsSync(path.join(workspaceRoot, 'docs', 'runbooks', 'paac-e3-staging-checklist.md')) &&
        existsSync(path.join(workspaceRoot, 'docs', 'paac-control-evidence.md')),
      evidence: [
        relativeEvidence(workspaceRoot, 'docs/runbooks/paac-e3-staging-acceptance.md'),
        relativeEvidence(workspaceRoot, 'docs/runbooks/paac-e3-staging-checklist.md'),
        relativeEvidence(workspaceRoot, 'docs/paac-control-evidence.md'),
      ],
      blockers: ['Staging runbooks or the control evidence hub are missing.'],
    },
    {
      id: 'provider-smoke',
      title: 'Provider smoke matrix is ready',
      domain: 'runtime',
      passed: providerSmokeMatrix.smokeCoverageReady,
      evidence: [
        providerSmokeMatrix.current,
        ...providerSmokeMatrix.rows.map((row) => `${row.title}: ${row.coverageStatus}`),
      ],
      blockers: providerSmokeMatrix.smokeCoverageReady
        ? []
        : ['Provider smoke readiness is not fully automated or the direct lanes are incomplete.'],
    },
    {
      id: 'evidence-bundle',
      title: 'Evidence bundle is assembled',
      domain: 'evidence',
      passed: evidenceBundle.length > 0,
      evidence: evidenceBundle,
      blockers: evidenceBundle.length > 0 ? [] : ['Evidence bundle is empty.'],
    },
  ]
}

function buildEvidenceBundle(
  qualificationRun: PaacQualificationServiceRun,
  providerSmokeMatrix: ProviderSmokeMatrixSummary,
  workspaceRoot: string,
): string[] {
  const bundle = new Set<string>([
    'src/server/paac-staging-evidence-loop.ts',
    'src/server/paac-qualification-service.ts',
    'src/server/provider-smoke-matrix.ts',
    'docs/runbooks/paac-e3-staging-acceptance.md',
    'docs/runbooks/paac-e3-staging-checklist.md',
    'docs/paac-control-evidence.md',
    ...qualificationRun.evidenceBundle,
    ...providerSmokeMatrix.evidence,
  ])
  if (existsSync(path.join(workspaceRoot, 'docs', 'paac-staging-evidence-loop.md'))) {
    bundle.add('docs/paac-staging-evidence-loop.md')
  }
  return [...bundle]
}

function relativeEvidence(root: string, target: string): string {
  const absolute = path.join(root, ...target.split('/'))
  return existsSync(absolute) ? target : `${target} (missing)`
}
