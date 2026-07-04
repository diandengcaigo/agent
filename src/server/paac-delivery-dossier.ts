import { existsSync } from 'node:fs'
import path from 'node:path'

import type { ProjectRow } from '@/db/schema'
import { getProject } from '@/server/project-service'
import { acceptanceBlockers, runPaacEnterpriseAcceptance, type PaacEnterpriseAcceptanceProfile } from '@/server/paac-enterprise-acceptance'
import { listRuntimeProviderCatalog } from '@/server/runtime-provider-catalog'

export interface PaacDeliveryDossierPlan {
  projectId: string
  releaseId: string
  deploymentProfile: PaacEnterpriseAcceptanceProfile
}

export interface PaacDeliveryDossierCheck {
  id: string
  title: string
  domain: string
  passed: boolean
  evidence: string[]
  blockers: string[]
}

export interface PaacDeliveryDossierRun {
  id: string
  projectId: string
  projectName: string
  releaseId: string
  deploymentProfile: PaacEnterpriseAcceptanceProfile
  passed: boolean
  summary: string
  generatedAt: number
  checks: PaacDeliveryDossierCheck[]
}

export async function runPaacDeliveryDossier(
  plan: PaacDeliveryDossierPlan,
  options: { env?: Record<string, string | undefined>; workspaceRoot?: string } = {},
): Promise<PaacDeliveryDossierRun> {
  const project = await requireProject(plan.projectId)
  const workspaceRoot = options.workspaceRoot ?? process.cwd()
  const enterpriseAcceptance = await runPaacEnterpriseAcceptance(plan, {
    env: options.env,
    workspaceRoot,
  })
  const checks = buildChecks(project, workspaceRoot, enterpriseAcceptance)
  const passed = checks.every((check) => check.passed)
  const failing = checks.filter((check) => !check.passed)

  return {
    id: `${plan.releaseId}:${project.id}:delivery`,
    projectId: project.id,
    projectName: project.name,
    releaseId: plan.releaseId,
    deploymentProfile: plan.deploymentProfile,
    passed,
    summary: passed
      ? `PAAC delivery dossier passed for ${project.name}.`
      : `PAAC delivery dossier blocked for ${project.name}: ${failing.map((check) => check.title).join('; ')}`,
    generatedAt: Date.now(),
    checks,
  }
}

function buildChecks(
  project: ProjectRow,
  root: string,
  enterpriseAcceptance: Awaited<ReturnType<typeof runPaacEnterpriseAcceptance>>,
): PaacDeliveryDossierCheck[] {
  const checks: PaacDeliveryDossierCheck[] = [
    {
      id: 'vertical-slice-01',
      title: 'Vertical slice 01 is documented',
      domain: 'delivery',
      passed: existsSync(path.join(root, 'docs', 'paac-vertical-slice-01.md')),
      evidence: [relativeEvidence(root, 'docs/paac-vertical-slice-01.md')],
      blockers: ['Vertical slice 01 document is missing.'],
    },
    {
      id: 'vertical-slice-01-evidence',
      title: 'Vertical slice 01 is backed by core project checks',
      domain: 'delivery',
      passed: enterpriseAcceptance.passed,
      evidence: [enterpriseAcceptance.summary, ...enterpriseAcceptance.checks.map((check) => `${check.title}: ${check.passed ? 'pass' : 'fail'}`)],
      blockers: acceptanceBlockers(enterpriseAcceptance),
    },
    {
      id: 'handover-pack',
      title: 'Support pack is documented',
      domain: 'handover',
      passed:
        existsSync(path.join(root, 'docs', 'paac-support-pack.md')) &&
        existsSync(path.join(root, 'docs', 'paac-raci.md')) &&
        existsSync(path.join(root, '.github', 'CODEOWNERS')),
      evidence: [
        relativeEvidence(root, 'docs/paac-support-pack.md'),
        relativeEvidence(root, 'docs/paac-raci.md'),
        relativeEvidence(root, '.github/CODEOWNERS'),
      ],
      blockers: ['Support pack or ownership baseline documents are missing.'],
    },
    {
      id: 'ops-runbooks',
      title: 'Runbooks and recovery entrypoints are documented',
      domain: 'ops',
      passed: [
        'docs/runbooks/index.md',
        'docs/runbooks/local-dev-server.md',
        'docs/runbooks/real-agent-smoke.md',
        'docs/runbooks/paac-enterprise-acceptance.md',
        'docs/runbooks/paac-delivery-dossier.md',
        'docs/runbooks/paac-backup-restore.md',
        'docs/runbooks/paac-release-gate.md',
        'docs/runbooks/paac-support-handover.md',
        'docs/runbooks/paac-provider-smoke.md',
        'docs/runbooks/paac-compose-deploy.md',
        'docs/runbooks/paac-validation-cleanup.md',
        'src/app/api/paac/backup/route.ts',
        'src/app/api/paac/restore/preview/route.ts',
        'src/app/api/paac/restore/confirm/route.ts',
      ].every((file) => existsSync(path.join(root, file))),
      evidence: [
        relativeEvidence(root, 'docs/runbooks/index.md'),
        relativeEvidence(root, 'docs/runbooks/local-dev-server.md'),
        relativeEvidence(root, 'docs/runbooks/real-agent-smoke.md'),
        relativeEvidence(root, 'docs/runbooks/paac-enterprise-acceptance.md'),
        relativeEvidence(root, 'docs/runbooks/paac-delivery-dossier.md'),
        relativeEvidence(root, 'docs/runbooks/paac-backup-restore.md'),
        relativeEvidence(root, 'docs/runbooks/paac-release-gate.md'),
        relativeEvidence(root, 'docs/runbooks/paac-support-handover.md'),
        relativeEvidence(root, 'docs/runbooks/paac-provider-smoke.md'),
        relativeEvidence(root, 'docs/runbooks/paac-compose-deploy.md'),
        relativeEvidence(root, 'docs/runbooks/paac-validation-cleanup.md'),
        relativeEvidence(root, 'src/app/api/paac/backup/route.ts'),
        relativeEvidence(root, 'src/app/api/paac/restore/preview/route.ts'),
        relativeEvidence(root, 'src/app/api/paac/restore/confirm/route.ts'),
      ],
      blockers: ['Runbooks or recovery routes are missing.'],
    },
    {
      id: 'runtime-catalog',
      title: 'Runtime provider catalog is available',
      domain: 'runtime',
      passed: listRuntimeProviderCatalog().length >= 4,
      evidence: listRuntimeProviderCatalog().map((provider) => `${provider.adapterName} · ${provider.profile}`),
      blockers: ['Runtime provider catalog is too small for the freeze baseline.'],
    },
    {
      id: 'runtime-extension-prs',
      title: 'Runtime extension PR directory is documented',
      domain: 'runtime',
      passed: existsSync(path.join(root, 'docs', 'paac-runtime-extension-prs.md')),
      evidence: [relativeEvidence(root, 'docs/paac-runtime-extension-prs.md')],
      blockers: ['Runtime extension PR directory is missing.'],
    },
    {
      id: 'compliance-baseline',
      title: 'Compliance baseline is documented',
      domain: 'security',
      passed:
        existsSync(path.join(root, 'docs', 'paac-compliance-baseline.md')) &&
        existsSync(path.join(root, 'docs', 'paac-supply-chain.md')) &&
        existsSync(path.join(root, 'docs', 'security', 'agent-permission-isolation.md')) &&
        existsSync(path.join(root, 'src', 'server', 'security.ts')) &&
        existsSync(path.join(root, 'src', 'server', 'provider-smoke-readiness.ts')) &&
        existsSync(path.join(root, 'docs', 'paac-freeze-baseline.md')) &&
        existsSync(path.join(root, 'docs', 'paac-support-pack.md')),
      evidence: [
        relativeEvidence(root, 'docs/paac-compliance-baseline.md'),
        relativeEvidence(root, 'docs/paac-supply-chain.md'),
        relativeEvidence(root, 'docs/security/agent-permission-isolation.md'),
        relativeEvidence(root, 'src/server/security.ts'),
        relativeEvidence(root, 'src/server/provider-smoke-readiness.ts'),
        relativeEvidence(root, 'docs/paac-freeze-baseline.md'),
        relativeEvidence(root, 'docs/paac-support-pack.md'),
      ],
      blockers: ['Compliance or freeze baseline document is missing.'],
    },
  ]

  if (!project.goal.trim()) {
    checks.push({
      id: 'project-goal',
      title: 'Project goal is populated',
      domain: 'project',
      passed: false,
      evidence: [`Project ${project.id} has an empty goal.`],
      blockers: ['Project goal is required for the final baseline.'],
    })
  }

  return checks
}

function relativeEvidence(root: string, target: string): string {
  const absolute = path.join(root, ...target.split('/'))
  return existsSync(absolute) ? target : `${target} (missing)`
}

async function requireProject(id: string): Promise<ProjectRow> {
  const project = await getProject(id)
  if (!project) {
    throw new Error(`PAAC project not found: ${id}`)
  }
  return project
}
