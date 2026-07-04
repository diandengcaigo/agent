import { existsSync } from 'node:fs'
import path from 'node:path'

import type { ProjectApprovalRow, ProjectEventRow, ProjectRow, ProjectTaskRow } from '@/db/schema'
import { getProject } from '@/server/project-service'
import { listProjectApprovals } from '@/server/paac-approval-service'
import { listProjectEvents } from '@/server/paac-event-service'
import { listProjectTasks } from '@/server/paac-task-service'
import { listRuntimeProviderCatalog } from '@/server/runtime-provider-catalog'
import { readProviderSmokeReadiness } from '@/server/provider-smoke-readiness'

export type PaacEnterpriseAcceptanceProfile = 'team' | 'enterprise' | 'regulated'

export interface PaacEnterpriseAcceptancePlan {
  projectId: string
  releaseId: string
  deploymentProfile: PaacEnterpriseAcceptanceProfile
}

export interface PaacEnterpriseAcceptanceCheck {
  id: string
  title: string
  domain: string
  passed: boolean
  evidence: string[]
  blockers: string[]
}

export interface PaacEnterpriseAcceptanceRun {
  id: string
  projectId: string
  projectName: string
  releaseId: string
  deploymentProfile: PaacEnterpriseAcceptanceProfile
  passed: boolean
  summary: string
  generatedAt: number
  checks: PaacEnterpriseAcceptanceCheck[]
}

export interface PaacEnterpriseAcceptanceOptions {
  env?: Record<string, string | undefined>
  workspaceRoot?: string
}

export async function runPaacEnterpriseAcceptance(
  plan: PaacEnterpriseAcceptancePlan,
  options: PaacEnterpriseAcceptanceOptions = {},
): Promise<PaacEnterpriseAcceptanceRun> {
  const project = await requireProject(plan.projectId)
  const [tasks, events, approvals] = await Promise.all([
    listProjectTasks(project.id),
    listProjectEvents(project.id),
    listProjectApprovals(project.id),
  ])

  const root = options.workspaceRoot ?? process.cwd()
  const env = options.env ?? process.env
  const providerReadiness = readProviderSmokeReadiness(env)
  const checks = buildChecks({
    project,
    tasks,
    events,
    approvals,
    root,
    providerReadiness,
    deploymentProfile: plan.deploymentProfile,
  })

  const passed = checks.every((check) => check.passed)
  const failing = checks.filter((check) => !check.passed)
  const summary = passed
    ? `PAAC enterprise acceptance passed for ${project.name} (${plan.deploymentProfile}).`
    : `PAAC enterprise acceptance failed for ${project.name} (${plan.deploymentProfile}): ${failing
        .map((check) => check.title)
        .join('; ')}`

  return {
    id: `${plan.releaseId}:${project.id}:${plan.deploymentProfile}`,
    projectId: project.id,
    projectName: project.name,
    releaseId: plan.releaseId,
    deploymentProfile: plan.deploymentProfile,
    passed,
    summary,
    generatedAt: Date.now(),
    checks,
  }
}

function buildChecks(args: {
  project: ProjectRow
  tasks: ProjectTaskRow[]
  events: ProjectEventRow[]
  approvals: ProjectApprovalRow[]
  root: string
  providerReadiness: ReturnType<typeof readProviderSmokeReadiness>
  deploymentProfile: PaacEnterpriseAcceptanceProfile
}): PaacEnterpriseAcceptanceCheck[] {
  const checks: PaacEnterpriseAcceptanceCheck[] = [
    {
      id: 'project-core',
      title: 'Project core record exists',
      domain: 'project',
      passed: Boolean(args.project.id && args.project.name.trim() && args.project.goal.trim()),
      evidence: [
        `Project ${args.project.id}`,
        `Status ${args.project.status}`,
        `Version ${args.project.version}`,
      ],
      blockers: [],
    },
    {
      id: 'task-loop',
      title: 'Project task loop exists',
      domain: 'task',
      passed: args.tasks.length > 0,
      evidence: [`${args.tasks.length} task(s)`],
      blockers:
        args.tasks.length > 0
          ? []
          : ['Create at least one PAAC project task before enterprise acceptance can pass.'],
    },
    {
      id: 'event-audit',
      title: 'Project event audit trail exists',
      domain: 'event',
      passed: args.events.length > 0,
      evidence: [`${args.events.length} event(s)`],
      blockers:
        args.events.length > 0
          ? []
          : ['Project events are required for a durable audit timeline.'],
    },
    {
      id: 'approval-loop',
      title: 'Project approval loop exists',
      domain: 'approval',
      passed: args.approvals.length > 0,
      evidence: [`${args.approvals.length} approval(s)`],
      blockers:
        args.approvals.length > 0
          ? []
          : ['Create at least one project approval to exercise the approval domain.'],
    },
    {
      id: 'docs-gap-registry',
      title: 'PAAC gap registry is tracked in docs',
      domain: 'handover',
      passed: existsSync(path.join(args.root, 'docs', 'paac-gap-registry.md')),
      evidence: [relativeEvidence(args.root, 'docs/paac-gap-registry.md')],
      blockers: ['The PAAC gap registry document is missing.'],
    },
    {
      id: 'docs-roadmap',
      title: 'PAAC execution roadmap is tracked in docs',
      domain: 'handover',
      passed: existsSync(path.join(args.root, 'docs', 'AgentHub-v2.1-roadmap.md')),
      evidence: [relativeEvidence(args.root, 'docs/AgentHub-v2.1-roadmap.md')],
      blockers: ['The AgentHub roadmap document is missing.'],
    },
    {
      id: 'runbooks',
      title: 'Core runbooks exist',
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
      ].every((file) => existsSync(path.join(args.root, file))),
      evidence: [
        relativeEvidence(args.root, 'docs/runbooks/index.md'),
        relativeEvidence(args.root, 'docs/runbooks/local-dev-server.md'),
        relativeEvidence(args.root, 'docs/runbooks/real-agent-smoke.md'),
        relativeEvidence(args.root, 'docs/runbooks/paac-enterprise-acceptance.md'),
        relativeEvidence(args.root, 'docs/runbooks/paac-delivery-dossier.md'),
        relativeEvidence(args.root, 'docs/runbooks/paac-backup-restore.md'),
        relativeEvidence(args.root, 'docs/runbooks/paac-release-gate.md'),
        relativeEvidence(args.root, 'docs/runbooks/paac-support-handover.md'),
        relativeEvidence(args.root, 'docs/runbooks/paac-provider-smoke.md'),
        relativeEvidence(args.root, 'docs/runbooks/paac-compose-deploy.md'),
        relativeEvidence(args.root, 'docs/runbooks/paac-validation-cleanup.md'),
      ],
      blockers: ['Core operational runbooks are missing.'],
    },
    {
      id: 'acceptance-evidence',
      title: 'Acceptance evidence docs exist',
      domain: 'handover',
      passed:
        existsSync(path.join(args.root, 'docs', 'validation', 'native-multi-agent-v1-acceptance.md')) &&
        existsSync(path.join(args.root, 'docs', 'validation', 'native-multi-agent-v1-release-summary.md')),
      evidence: [
        relativeEvidence(args.root, 'docs/validation/native-multi-agent-v1-acceptance.md'),
        relativeEvidence(args.root, 'docs/validation/native-multi-agent-v1-release-summary.md'),
      ],
      blockers: ['Acceptance evidence docs are missing.'],
    },
  ]

  if (args.deploymentProfile !== 'team') {
    checks.push({
      id: 'runtime-catalog',
      title: 'Runtime provider catalog exists',
      domain: 'runtime',
      passed: listRuntimeProviderCatalog().length > 0,
      evidence: [`${listRuntimeProviderCatalog().length} runtime provider entries`],
      blockers: ['Runtime provider catalog is empty.'],
    })
    checks.push({
      id: 'backup-restore-baseline',
      title: 'PAAC backup/restore routes exist',
      domain: 'ops',
      passed:
        existsSync(path.join(args.root, 'src', 'app', 'api', 'paac', 'backup', 'route.ts')) &&
        existsSync(path.join(args.root, 'src', 'app', 'api', 'paac', 'restore', 'preview', 'route.ts')) &&
        existsSync(path.join(args.root, 'src', 'app', 'api', 'paac', 'restore', 'confirm', 'route.ts')),
      evidence: [
        relativeEvidence(args.root, 'src/app/api/paac/backup/route.ts'),
        relativeEvidence(args.root, 'src/app/api/paac/restore/preview/route.ts'),
        relativeEvidence(args.root, 'src/app/api/paac/restore/confirm/route.ts'),
      ],
      blockers: ['PAAC backup/restore routes are missing.'],
    })
  }

  if (args.deploymentProfile !== 'team') {
    checks.push({
      id: 'provider-smoke',
      title: 'Provider smoke readiness is configured',
      domain: 'runtime',
      passed: args.providerReadiness.automatedReady,
      evidence: [args.providerReadiness.command, ...args.providerReadiness.notes],
      blockers: args.providerReadiness.automatedReady
        ? []
        : args.providerReadiness.missing.map((missing) => `Missing provider smoke input: ${missing}`),
    })
  }

  if (args.deploymentProfile === 'regulated') {
    checks.push({
      id: 'ownership-baseline',
      title: 'Ownership baseline is present',
      domain: 'governance',
      passed:
        existsSync(path.join(args.root, '.github', 'CODEOWNERS')) &&
        existsSync(path.join(args.root, 'docs', 'paac-raci.md')),
      evidence: [
        relativeEvidence(args.root, '.github/CODEOWNERS'),
        relativeEvidence(args.root, 'docs/paac-raci.md'),
      ],
      blockers: ['CODEOWNERS or RACI baseline is missing.'],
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

export function summarizePaacEnterpriseAcceptance(run: PaacEnterpriseAcceptanceRun): string {
  const failing = run.checks.filter((check) => !check.passed)
  if (run.passed) {
    return `${run.projectName} passed ${run.deploymentProfile} acceptance with ${run.checks.length} checks.`
  }
  return `${run.projectName} failed ${run.deploymentProfile} acceptance: ${failing.map((check) => check.title).join('; ')}`
}

export function acceptanceBlockers(run: PaacEnterpriseAcceptanceRun): string[] {
  return run.checks.flatMap((check) => (check.passed ? [] : check.blockers))
}
