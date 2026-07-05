import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export type TenantContextStatus = 'pass' | 'warn' | 'fail' | 'n/a'

export interface TenantContextCheck {
  id: string
  title: string
  target: string
  status: TenantContextStatus
  current: string
  evidence: string[]
}

export interface TenantContextScenario {
  id: string
  title: string
  description: string
  expectedShape: string
}

export interface TenantContextSummary {
  identitySignals: number
  runtimeSignals: number
  managementSignals: number
  documentationSignals: number
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: TenantContextCheck[]
  scenarios: TenantContextScenario[]
  evidence: string[]
}

interface TenantContextSnapshot {
  identitySignals: string[]
  runtimeSignals: string[]
  managementSignals: string[]
  documentationSignals: string[]
}

const SOURCE_FILES = {
  schema: 'src/db/schema.ts',
  projectService: 'src/server/project-service.ts',
  enterpriseAcceptance: 'src/server/paac-enterprise-acceptance.ts',
  deliveryDossier: 'src/server/paac-delivery-dossier.ts',
  releaseRun: 'src/server/paac-release-run.ts',
  managementPage: 'src/app/management/page.tsx',
  managementPaacPage: 'src/app/management/paac/page.tsx',
  controlEvidence: 'docs/paac-control-evidence.md',
  diffLedger: 'docs/paac-diff-ledger.md',
  tenantIsolation: 'docs/paac-tenant-isolation-suite.md',
}

const MIN_SIGNAL_COUNTS = {
  identitySignals: 4,
  runtimeSignals: 4,
  managementSignals: 2,
  documentationSignals: 4,
}

export async function getTenantContextSummary(): Promise<TenantContextSummary> {
  return summarizeTenantContext(readTenantContextSnapshot())
}

export function summarizeTenantContext(snapshot: TenantContextSnapshot): TenantContextSummary {
  const checks: TenantContextCheck[] = [
    {
      id: 'tenant-identity',
      title: 'Tenant identity fields',
      target: 'Project identity and ownership stay explicit',
      status: snapshot.identitySignals.length >= MIN_SIGNAL_COUNTS.identitySignals ? 'pass' : 'fail',
      current: `${snapshot.identitySignals.length} identity signals found`,
      evidence: snapshot.identitySignals,
    },
    {
      id: 'tenant-runtime',
      title: 'Runtime context propagation',
      target: 'Project context flows through acceptance, dossier, and release entrypoints',
      status: snapshot.runtimeSignals.length >= MIN_SIGNAL_COUNTS.runtimeSignals ? 'pass' : 'fail',
      current: `${snapshot.runtimeSignals.length} runtime signals found`,
      evidence: snapshot.runtimeSignals,
    },
    {
      id: 'tenant-management',
      title: 'Management surface',
      target: 'The management surfaces carry an active project selection',
      status: snapshot.managementSignals.length >= MIN_SIGNAL_COUNTS.managementSignals ? 'pass' : 'fail',
      current: `${snapshot.managementSignals.length} management signals found`,
      evidence: snapshot.managementSignals,
    },
    {
      id: 'tenant-documentation',
      title: 'Documentation trail',
      target: 'The tenant context baseline is discoverable from docs and evidence pages',
      status: snapshot.documentationSignals.length >= MIN_SIGNAL_COUNTS.documentationSignals ? 'pass' : 'fail',
      current: `${snapshot.documentationSignals.length} documentation signals found`,
      evidence: snapshot.documentationSignals,
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    identitySignals: snapshot.identitySignals.length,
    runtimeSignals: snapshot.runtimeSignals.length,
    managementSignals: snapshot.managementSignals.length,
    documentationSignals: snapshot.documentationSignals.length,
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    checks,
    scenarios: [
      {
        id: 'project-selection',
        title: 'Project selection',
        description: 'Select a PAAC project and keep acceptance, dossier, and release actions aligned to it.',
        expectedShape: 'the active project remains the root context for all downstream operations.',
      },
      {
        id: 'runtime-propagation',
        title: 'Runtime propagation',
        description: 'Run acceptance, dossier, and release from the same project context.',
        expectedShape: 'projectId, releaseId, and deployment profile stay consistent across the chain.',
      },
      {
        id: 'owner-autonomy',
        title: 'Owner and autonomy',
        description: 'Inspect the project owner and autonomy level inside the tenant context baseline.',
        expectedShape: 'ownership and autonomy stay visible instead of being implied by UI state.',
      },
      {
        id: 'documentation-follow-through',
        title: 'Documentation follow-through',
      description: 'Open the control console, evidence hub, and diff ledger from the same context.',
      expectedShape: 'operators can trace the current tenant context without leaving the PAAC control surface.',
    },
    ],
    evidence: [
      'src/db/schema.ts',
      'src/server/project-service.ts',
      'src/server/paac-enterprise-acceptance.ts',
      'src/server/paac-delivery-dossier.ts',
      'src/server/paac-release-run.ts',
      'src/app/management/page.tsx',
      'src/app/management/paac/page.tsx',
      'docs/paac-control-evidence.md',
      'docs/paac-diff-ledger.md',
      'docs/paac-tenant-isolation-suite.md',
    ],
  }
}

function readTenantContextSnapshot(): TenantContextSnapshot {
  const schemaText = readText(SOURCE_FILES.schema)
  const projectServiceText = readText(SOURCE_FILES.projectService)
  const enterpriseAcceptanceText = readText(SOURCE_FILES.enterpriseAcceptance)
  const deliveryDossierText = readText(SOURCE_FILES.deliveryDossier)
  const releaseRunText = readText(SOURCE_FILES.releaseRun)
  const managementPageText = readText(SOURCE_FILES.managementPage)
  const managementPaacPageText = readText(SOURCE_FILES.managementPaacPage)
  const controlEvidenceText = readText(SOURCE_FILES.controlEvidence)
  const diffLedgerText = readText(SOURCE_FILES.diffLedger)
  const tenantIsolationText = readText(SOURCE_FILES.tenantIsolation)

  return {
    identitySignals: [
      hasText(schemaText, ['ownerId: text(', 'autonomyLevel: integer('])
        ? 'src/db/schema.ts: project ownership and autonomy'
        : null,
      hasText(schemaText, ['primaryConversationId: text(', 'workspaceId: text('])
        ? 'src/db/schema.ts: tenant context links'
        : null,
      hasText(projectServiceText, ['ownerId: \'local-user\'', 'autonomyLevel'])
        ? 'src/server/project-service.ts: owner and autonomy defaults'
        : null,
      hasText(projectServiceText, ['primaryConversationId', 'updateProject', 'createProject'])
        ? 'src/server/project-service.ts: primary conversation propagation'
        : null,
    ].filter((signal): signal is string => Boolean(signal)),
    runtimeSignals: [
      hasText(enterpriseAcceptanceText, ['projectId', 'releaseId', 'deploymentProfile'])
        ? 'src/server/paac-enterprise-acceptance.ts: acceptance plan carries projectId'
        : null,
      hasText(deliveryDossierText, ['projectId', 'releaseId', 'deploymentProfile'])
        ? 'src/server/paac-delivery-dossier.ts: dossier plan carries projectId'
        : null,
      hasText(releaseRunText, ['projectId', 'acceptanceRun', 'dossierRun'])
        ? 'src/server/paac-release-run.ts: release run preserves projectId'
        : null,
      hasText(releaseRunText, ['deploymentProfile', 'releaseId'])
        ? 'src/server/paac-release-run.ts: release identity stays bound to the same context'
        : null,
    ].filter((signal): signal is string => Boolean(signal)),
    managementSignals: [
      hasText(managementPageText, ['activeProjectId', 'loadManagementData'])
        ? 'src/app/management/page.tsx: active project selection'
        : null,
      hasText(managementPaacPageText, ['activeProjectId', 'Run acceptance', 'Run release'])
        ? 'src/app/management/paac/page.tsx: PAAC control surface project selector'
        : null,
    ].filter((signal): signal is string => Boolean(signal)),
    documentationSignals: [
      hasText(managementPaacPageText, ['PAAC 控制台', '/docs/paac-diff-ledger.md'])
        ? 'src/app/management/paac/page.tsx: control console'
        : null,
      hasText(controlEvidenceText, ['/management/paac', 'docs/paac-control-evidence.md', 'docs/paac-diff-ledger.md'])
        ? 'docs/paac-control-evidence.md: evidence hub'
        : null,
      hasText(diffLedgerText, ['PAAC-121', 'Tenant Context'])
        ? 'docs/paac-diff-ledger.md: tenant context ledger row'
        : null,
      hasText(tenantIsolationText, ['租户隔离不是抽象口号', '项目、workspace 和 agent 三层边界同时可见'])
        ? 'docs/paac-tenant-isolation-suite.md: related boundary baseline'
        : null,
      hasText(managementPageText, ['activeProjectId', 'loadManagementData'])
        ? 'src/app/management/page.tsx: management control surface'
        : null,
    ].filter((signal): signal is string => Boolean(signal)),
  }
}

function readText(relPath: string): string {
  try {
    return readFileSync(abs(relPath), 'utf8')
  } catch {
    return ''
  }
}

function abs(relPath: string): string {
  return join(process.cwd(), relPath)
}

function hasText(text: string, snippets: string[]): boolean {
  return snippets.every((snippet) => text.includes(snippet))
}
