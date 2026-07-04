import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export type PaacReleaseRunSuiteStatus = 'pass' | 'warn' | 'fail' | 'n/a'

export interface PaacReleaseRunSuiteCheck {
  id: string
  title: string
  target: string
  status: PaacReleaseRunSuiteStatus
  current: string
  evidence: string[]
}

export interface PaacReleaseRunSuiteScenario {
  id: string
  title: string
  description: string
  expectedShape: string
}

export interface PaacReleaseRunSuiteSummary {
  releaseSignals: number
  runtimeSignals: number
  docsSignals: number
  controlSurfaceSignals: number
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: PaacReleaseRunSuiteCheck[]
  scenarios: PaacReleaseRunSuiteScenario[]
  evidence: string[]
}

interface PaacReleaseRunSuiteSnapshot {
  releaseSignals: string[]
  runtimeSignals: string[]
  docsSignals: string[]
  controlSurfaceSignals: string[]
}

const SOURCE_FILES = {
  releaseRun: 'src/server/paac-release-run.ts',
  releaseRunTest: 'src/server/paac-release-run.test.ts',
  releaseRoute: 'src/app/api/projects/[id]/release-run/route.ts',
  enterpriseAcceptance: 'src/server/paac-enterprise-acceptance.ts',
  deliveryDossier: 'src/server/paac-delivery-dossier.ts',
  releaseNoteTemplate: 'docs/paac-v6.0-baseline-release.md',
  releaseGateRunbook: 'docs/runbooks/paac-release-gate.md',
  acceptanceRunbook: 'docs/runbooks/paac-enterprise-acceptance.md',
  dossierRunbook: 'docs/runbooks/paac-delivery-dossier.md',
  stagingAcceptance: 'docs/runbooks/paac-e3-staging-acceptance.md',
  stagingChecklist: 'docs/runbooks/paac-e3-staging-checklist.md',
  controlEvidence: 'docs/paac-control-evidence.md',
  diffLedger: 'docs/paac-diff-ledger.md',
  managementPage: 'src/app/management/paac/page.tsx',
}

const MIN_SIGNAL_COUNTS = {
  releaseSignals: 4,
  runtimeSignals: 4,
  docsSignals: 5,
  controlSurfaceSignals: 3,
}

export async function getPaacReleaseRunSuiteSummary(): Promise<PaacReleaseRunSuiteSummary> {
  return summarizePaacReleaseRunSuite(readSnapshot())
}

export function summarizePaacReleaseRunSuite(
  snapshot: PaacReleaseRunSuiteSnapshot,
): PaacReleaseRunSuiteSummary {
  const checks: PaacReleaseRunSuiteCheck[] = [
    {
      id: 'release-composition',
      title: 'Release composition',
      target: 'Acceptance and dossier compose into a release run',
      status: snapshot.releaseSignals.length >= MIN_SIGNAL_COUNTS.releaseSignals ? 'pass' : 'fail',
      current: `${snapshot.releaseSignals.length} release composition signals found`,
      evidence: snapshot.releaseSignals,
    },
    {
      id: 'runtime-entrypoints',
      title: 'Runtime entrypoints',
      target: 'Release run keeps project, release, and profile identity explicit',
      status: snapshot.runtimeSignals.length >= MIN_SIGNAL_COUNTS.runtimeSignals ? 'pass' : 'fail',
      current: `${snapshot.runtimeSignals.length} runtime signals found`,
      evidence: snapshot.runtimeSignals,
    },
    {
      id: 'docs-entrypoints',
      title: 'Documentation entrypoints',
      target: 'Release note, runbooks, and checklist are linked',
      status: snapshot.docsSignals.length >= MIN_SIGNAL_COUNTS.docsSignals ? 'pass' : 'fail',
      current: `${snapshot.docsSignals.length} doc signals found`,
      evidence: snapshot.docsSignals,
    },
    {
      id: 'control-surface',
      title: 'Control surface entrypoints',
      target: 'Management page surfaces the release run path',
      status: snapshot.controlSurfaceSignals.length >= MIN_SIGNAL_COUNTS.controlSurfaceSignals ? 'pass' : 'fail',
      current: `${snapshot.controlSurfaceSignals.length} control surface signals found`,
      evidence: snapshot.controlSurfaceSignals,
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    releaseSignals: snapshot.releaseSignals.length,
    runtimeSignals: snapshot.runtimeSignals.length,
    docsSignals: snapshot.docsSignals.length,
    controlSurfaceSignals: snapshot.controlSurfaceSignals.length,
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    checks,
    scenarios: [
      {
        id: 'happy-path-release',
        title: 'Happy path release',
        description: 'Run release run for a project that already passes acceptance and dossier.',
        expectedShape: 'release passes, with nested acceptance and dossier evidence preserved.',
      },
      {
        id: 'blocked-release',
        title: 'Blocked release',
        description: 'Run release run before the project has a valid task or approval loop.',
        expectedShape: 'release is blocked and failing checks explain which upstream gate failed first.',
      },
      {
        id: 'template-fill',
        title: 'Release note template fill',
        description: 'Fill the V6.0 baseline release note template from the same release metadata.',
        expectedShape: 'owner, approver, validation summary, and sign-off fields are ready to copy into a release note.',
      },
      {
        id: 'control-surface-review',
        title: 'Control surface review',
        description: 'Review the release run entry on the PAAC control surface and the supporting docs.',
        expectedShape: 'operators can navigate from one visible release baseline to the rest of the release pack.',
      },
    ],
    evidence: [
      'src/server/paac-release-run.ts',
      'src/server/paac-release-run.test.ts',
      'src/app/api/projects/[id]/release-run/route.ts',
      'src/server/paac-enterprise-acceptance.ts',
      'src/server/paac-delivery-dossier.ts',
      'docs/paac-v6.0-baseline-release.md',
      'docs/runbooks/paac-release-gate.md',
      'docs/runbooks/paac-enterprise-acceptance.md',
      'docs/runbooks/paac-delivery-dossier.md',
      'docs/runbooks/paac-e3-staging-acceptance.md',
      'docs/runbooks/paac-e3-staging-checklist.md',
      'src/app/management/paac/page.tsx',
      'docs/paac-control-evidence.md',
      'docs/paac-diff-ledger.md',
    ],
  }
}

function readSnapshot(): PaacReleaseRunSuiteSnapshot {
  const releaseRunText = readText(SOURCE_FILES.releaseRun)
  const releaseRunTestText = readText(SOURCE_FILES.releaseRunTest)
  const releaseRouteText = readText(SOURCE_FILES.releaseRoute)
  const enterpriseAcceptanceText = readText(SOURCE_FILES.enterpriseAcceptance)
  const deliveryDossierText = readText(SOURCE_FILES.deliveryDossier)
  const releaseNoteTemplateText = readText(SOURCE_FILES.releaseNoteTemplate)
  const releaseGateRunbookText = readText(SOURCE_FILES.releaseGateRunbook)
  const acceptanceRunbookText = readText(SOURCE_FILES.acceptanceRunbook)
  const dossierRunbookText = readText(SOURCE_FILES.dossierRunbook)
  const stagingAcceptanceText = readText(SOURCE_FILES.stagingAcceptance)
  const stagingChecklistText = readText(SOURCE_FILES.stagingChecklist)
  const controlEvidenceText = readText(SOURCE_FILES.controlEvidence)
  const diffLedgerText = readText(SOURCE_FILES.diffLedger)
  const managementPageText = readText(SOURCE_FILES.managementPage)

  return {
    releaseSignals: [
      hasText(releaseRunText, ['runPaacEnterpriseAcceptance', 'runPaacDeliveryDossier'])
        ? 'src/server/paac-release-run.ts: composed from acceptance and dossier'
        : null,
      hasText(releaseRunText, ['acceptanceRun', 'dossierRun'])
        ? 'src/server/paac-release-run.ts: nested runs are preserved'
        : null,
      hasText(releaseRunTestText, ['composes acceptance and dossier into a single release run'])
        ? 'src/server/paac-release-run.test.ts: composition test'
        : null,
      hasText(releaseRunText, ['passed = checks.every']) ? 'src/server/paac-release-run.ts: passed state derives from checks' : null,
      hasText(releaseRunText, ['releaseId', 'projectId']) ? 'src/server/paac-release-run.ts: release identity is explicit' : null,
    ].filter((signal): signal is string => Boolean(signal)),
    runtimeSignals: [
      hasText(releaseRunText, ['deploymentProfile']) ? 'src/server/paac-release-run.ts: deployment profile carried through' : null,
      hasText(releaseRouteText, ['parseDeploymentProfile', 'releaseId']) ? 'src/app/api/projects/[id]/release-run/route.ts: route input normalization' : null,
      hasText(enterpriseAcceptanceText, ['projectId', 'releaseId', 'deploymentProfile'])
        ? 'src/server/paac-enterprise-acceptance.ts: acceptance plan identity'
        : null,
      hasText(deliveryDossierText, ['projectId', 'releaseId', 'deploymentProfile'])
        ? 'src/server/paac-delivery-dossier.ts: dossier plan identity'
        : null,
    ].filter((signal): signal is string => Boolean(signal)),
    docsSignals: [
      hasText(releaseNoteTemplateText, ['Release Metadata', 'Validation Summary', 'Sign-off'])
        ? 'docs/paac-v6.0-baseline-release.md: release note template'
        : null,
      hasText(releaseGateRunbookText, ['PAAC release gate']) ? 'docs/runbooks/paac-release-gate.md: release gate runbook' : null,
      hasText(acceptanceRunbookText, ['PAAC enterprise acceptance']) ? 'docs/runbooks/paac-enterprise-acceptance.md: acceptance runbook' : null,
      hasText(dossierRunbookText, ['PAAC delivery dossier']) ? 'docs/runbooks/paac-delivery-dossier.md: dossier runbook' : null,
      hasText(stagingAcceptanceText, ['PAAC E3 Staging Acceptance']) ? 'docs/runbooks/paac-e3-staging-acceptance.md: staging acceptance' : null,
      hasText(stagingChecklistText, ['staging checklist']) ? 'docs/runbooks/paac-e3-staging-checklist.md: staging checklist' : null,
      hasText(diffLedgerText, ['PAAC-125', 'Agent Release/Run']) ? 'docs/paac-diff-ledger.md: release run ledger row' : null,
    ].filter((signal): signal is string => Boolean(signal)),
    controlSurfaceSignals: [
      hasText(managementPageText, ['release-run', 'releaseId', 'PAAC 控制台']) ? 'src/app/management/paac/page.tsx: release run surface' : null,
      hasText(controlEvidenceText, ['docs/paac-v6.0-baseline-release.md', 'docs/runbooks/paac-release-gate.md'])
        ? 'docs/paac-control-evidence.md: release evidence entries'
        : null,
      hasText(diffLedgerText, ['PAAC-125', 'Agent Release/Run']) ? 'docs/paac-diff-ledger.md: release run ledger row' : null,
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
  const normalizedText = text.toLowerCase()
  return snippets.every((snippet) => normalizedText.includes(snippet.toLowerCase()))
}
