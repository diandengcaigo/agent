import type { PaacDeliveryDossierRun, PaacDeliveryDossierPlan } from '@/server/paac-delivery-dossier'
import { runPaacDeliveryDossier } from '@/server/paac-delivery-dossier'
import {
  acceptanceBlockers,
  runPaacEnterpriseAcceptance,
  type PaacEnterpriseAcceptanceRun,
  type PaacEnterpriseAcceptanceProfile,
} from '@/server/paac-enterprise-acceptance'
import {
  getProviderSmokeMatrixSummary,
  type ProviderSmokeMatrixSummary,
} from '@/server/provider-smoke-matrix'

export type PaacQualificationServicePlan = PaacDeliveryDossierPlan

export type PaacQualificationServiceStatus = 'pass' | 'warn' | 'fail'

export interface PaacQualificationServiceCheck {
  id: string
  title: string
  domain: string
  passed: boolean
  evidence: string[]
  blockers: string[]
}

export interface PaacQualificationServiceRun {
  id: string
  projectId: string
  projectName: string
  releaseId: string
  deploymentProfile: PaacEnterpriseAcceptanceProfile
  qualified: boolean
  status: PaacQualificationServiceStatus
  current: string
  summary: string
  generatedAt: number
  checks: PaacQualificationServiceCheck[]
  evidenceBundle: string[]
  acceptanceRun: PaacEnterpriseAcceptanceRun
  dossierRun: PaacDeliveryDossierRun
  providerSmokeMatrix: ProviderSmokeMatrixSummary
}

export async function runPaacQualificationService(
  plan: PaacQualificationServicePlan,
  options: { env?: Record<string, string | undefined>; workspaceRoot?: string } = {},
): Promise<PaacQualificationServiceRun> {
  const acceptanceRun = await runPaacEnterpriseAcceptance(
    {
      projectId: plan.projectId,
      releaseId: plan.releaseId,
      deploymentProfile: plan.deploymentProfile,
    },
    options,
  )
  const dossierRun = await runPaacDeliveryDossier(plan, options)
  const providerSmokeMatrix = getProviderSmokeMatrixSummary(options.env ?? process.env)
  return summarizePaacQualificationService({
    plan,
    acceptanceRun,
    dossierRun,
    providerSmokeMatrix,
  })
}

export function summarizePaacQualificationService(args: {
  plan: PaacQualificationServicePlan
  acceptanceRun: PaacEnterpriseAcceptanceRun
  dossierRun: PaacDeliveryDossierRun
  providerSmokeMatrix: ProviderSmokeMatrixSummary
}): PaacQualificationServiceRun {
  const evidenceBundle = buildEvidenceBundle(
    args.acceptanceRun,
    args.dossierRun,
    args.providerSmokeMatrix,
  )
  const checks = buildChecks(
    args.acceptanceRun,
    args.dossierRun,
    args.providerSmokeMatrix,
    evidenceBundle,
  )
  const qualified = checks.every((check) => check.passed)
  const hasWarnings = args.providerSmokeMatrix.rows.some((row) => row.coverageStatus === 'warn')
  const status: PaacQualificationServiceStatus = qualified ? (hasWarnings ? 'warn' : 'pass') : 'fail'
  const failing = checks.filter((check) => !check.passed)

  return {
    id: `${args.plan.releaseId}:${args.plan.projectId}:qualification`,
    projectId: args.plan.projectId,
    projectName: args.acceptanceRun.projectName,
    releaseId: args.plan.releaseId,
    deploymentProfile: args.plan.deploymentProfile,
    qualified,
    status,
    current: qualified
      ? hasWarnings
        ? `Qualification passed for ${args.acceptanceRun.projectName} with explicit provider smoke lanes for Codex and Claude Code.`
        : `Qualification passed for ${args.acceptanceRun.projectName}.`
      : `Qualification blocked for ${args.acceptanceRun.projectName}: ${failing
          .map((check) => check.title)
          .join('; ')}`,
    summary: qualified
      ? `PAAC qualification service passed for ${args.acceptanceRun.projectName}.`
      : `PAAC qualification service blocked for ${args.acceptanceRun.projectName}: ${failing
          .map((check) => check.title)
          .join('; ')}`,
    generatedAt: Date.now(),
    checks,
    evidenceBundle,
    acceptanceRun: args.acceptanceRun,
    dossierRun: args.dossierRun,
    providerSmokeMatrix: args.providerSmokeMatrix,
  }
}

function buildChecks(
  acceptanceRun: PaacEnterpriseAcceptanceRun,
  dossierRun: PaacDeliveryDossierRun,
  providerSmokeMatrix: ProviderSmokeMatrixSummary,
  evidenceBundle: string[],
): PaacQualificationServiceCheck[] {
  return [
    {
      id: 'enterprise-acceptance',
      title: 'Enterprise acceptance passed',
      domain: 'acceptance',
      passed: acceptanceRun.passed,
      evidence: [
        acceptanceRun.summary,
        ...acceptanceRun.checks.map((check) => `${check.title}: ${check.passed ? 'pass' : 'fail'}`),
      ],
      blockers: acceptanceBlockers(acceptanceRun),
    },
    {
      id: 'delivery-dossier',
      title: 'Delivery dossier passed',
      domain: 'delivery',
      passed: dossierRun.passed,
      evidence: [
        dossierRun.summary,
        ...dossierRun.checks.map((check) => `${check.title}: ${check.passed ? 'pass' : 'fail'}`),
      ],
      blockers: dossierRun.checks.flatMap((check) => (check.passed ? [] : check.blockers)),
    },
    {
      id: 'provider-smoke-matrix',
      title: 'Provider smoke lanes are explicit',
      domain: 'runtime',
      passed: providerSmokeMatrix.smokeCoverageReady,
      evidence: [
        providerSmokeMatrix.current,
        ...providerSmokeMatrix.rows.map((row) => `${row.title}: ${row.coverageStatus}`),
      ],
      blockers: providerSmokeMatrix.smokeCoverageReady
        ? []
        : providerSmokeMatrix.readiness.provider
          ? [
              `Provider smoke is configured for ${providerSmokeMatrix.readiness.provider}, but the direct lanes are still incomplete.`,
              ...providerSmokeMatrix.readiness.missing.map((item) => `Missing provider smoke input: ${item}`),
            ]
          : providerSmokeMatrix.readiness.missing.map((item) => `Missing provider smoke input: ${item}`),
    },
    {
      id: 'evidence-bundle',
      title: 'Qualification evidence bundle is assembled',
      domain: 'evidence',
      passed: evidenceBundle.length > 0,
      evidence: evidenceBundle,
      blockers: evidenceBundle.length > 0 ? [] : ['Qualification evidence bundle is empty.'],
    },
  ]
}

function buildEvidenceBundle(
  acceptanceRun: PaacEnterpriseAcceptanceRun,
  dossierRun: PaacDeliveryDossierRun,
  providerSmokeMatrix: ProviderSmokeMatrixSummary,
): string[] {
  const bundle = new Set<string>([
    'src/server/paac-qualification-service.ts',
    'src/server/paac-enterprise-acceptance.ts',
    'src/server/paac-delivery-dossier.ts',
    'src/server/provider-smoke-matrix.ts',
    ...acceptanceRun.checks.map((check) => `acceptance:${check.title}`),
    ...dossierRun.checks.map((check) => `dossier:${check.title}`),
    ...providerSmokeMatrix.rows.map((row) => `smoke:${row.title}`),
    ...providerSmokeMatrix.evidence,
  ])
  return [...bundle]
}
