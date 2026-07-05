import type { PaacDeliveryDossierRun } from '@/server/paac-delivery-dossier'
import {
  runPaacDeliveryDossier,
  type PaacDeliveryDossierPlan,
} from '@/server/paac-delivery-dossier'
import {
  acceptanceBlockers,
  runPaacEnterpriseAcceptance,
  type PaacEnterpriseAcceptanceRun,
} from '@/server/paac-enterprise-acceptance'

export type PaacReleaseRunPlan = PaacDeliveryDossierPlan

export interface PaacReleaseRunCheck {
  id: string
  title: string
  domain: string
  passed: boolean
  evidence: string[]
  blockers: string[]
}

export interface PaacReleaseRun {
  id: string
  projectId: string
  projectName: string
  releaseId: string
  deploymentProfile: PaacReleaseRunPlan['deploymentProfile']
  passed: boolean
  summary: string
  generatedAt: number
  checks: PaacReleaseRunCheck[]
  acceptanceRun: PaacEnterpriseAcceptanceRun
  dossierRun: PaacDeliveryDossierRun
}

export async function runPaacReleaseRun(
  plan: PaacReleaseRunPlan,
  options: { env?: Record<string, string | undefined>; workspaceRoot?: string } = {},
): Promise<PaacReleaseRun> {
  const acceptanceRun = await runPaacEnterpriseAcceptance(
    {
      projectId: plan.projectId,
      releaseId: plan.releaseId,
      deploymentProfile: plan.deploymentProfile,
    },
    options,
  )
  const dossierRun = await runPaacDeliveryDossier(plan, options)
  const checks = buildChecks(acceptanceRun, dossierRun)
  const passed = checks.every((check) => check.passed)
  const failing = checks.filter((check) => !check.passed)

  return {
    id: `${plan.releaseId}:${acceptanceRun.projectId}:release`,
    projectId: acceptanceRun.projectId,
    projectName: acceptanceRun.projectName,
    releaseId: plan.releaseId,
    deploymentProfile: plan.deploymentProfile,
    passed,
    summary: passed
      ? `PAAC release run passed for ${acceptanceRun.projectName}.`
      : `PAAC release run blocked for ${acceptanceRun.projectName}: ${failing
          .map((check) => check.title)
          .join('; ')}`,
    generatedAt: Date.now(),
    checks,
    acceptanceRun,
    dossierRun,
  }
}

function buildChecks(
  acceptanceRun: PaacEnterpriseAcceptanceRun,
  dossierRun: PaacDeliveryDossierRun,
): PaacReleaseRunCheck[] {
  return [
    {
      id: 'enterprise-acceptance',
      title: 'Enterprise acceptance passed',
      domain: 'acceptance',
      passed: acceptanceRun.passed,
      evidence: [acceptanceRun.summary, ...acceptanceRun.checks.map((check) => `${check.title}: ${check.passed ? 'pass' : 'fail'}`)],
      blockers: acceptanceBlockers(acceptanceRun),
    },
    {
      id: 'delivery-dossier',
      title: 'Delivery dossier passed',
      domain: 'delivery',
      passed: dossierRun.passed,
      evidence: [dossierRun.summary, ...dossierRun.checks.map((check) => `${check.title}: ${check.passed ? 'pass' : 'fail'}`)],
      blockers: dossierRun.checks.flatMap((check) => (check.passed ? [] : check.blockers)),
    },
  ]
}
