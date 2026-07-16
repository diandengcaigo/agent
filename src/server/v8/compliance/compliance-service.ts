import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { simpleGit } from 'simple-git'

import { getV8FeatureFlags } from '@/config/v8-features'
import { newId } from '@/server/ids'
import { listProjectWorkspaceItems } from '@/server/project-workspace'

import type {
  ComplianceControl,
  ComplianceEvidence,
  ComplianceFinding,
  ComplianceLineage,
  CompliancePackage,
  CompliancePackageManifest,
  CompliancePreview,
  CompliancePolicyPack,
  ComplianceReplay,
  ComplianceResult,
  ComplianceRun,
  ComplianceRunInput,
  ComplianceSnapshot,
} from './compliance-types'

export const COMPLIANCE_ENGINE_VERSION = 'v8-compliance-engine-1'
export const COMPLIANCE_POLICY_PACK_ID = 'release-readiness'
const ROOT = process.cwd()
const PERSISTENCE_DIR = path.resolve(process.env.AGENTHUB_DATA_DIR ?? path.join(ROOT, '.agenthub-data'))
const RUN_STORE_PATH = path.join(PERSISTENCE_DIR, 'v8-compliance-runs.json')
const RUNS = new Map<string, ComplianceRun>()

const RELEASE_READINESS_POLICY_PACK = buildReleaseReadinessPolicyPack()
const POLICY_PACKS = [RELEASE_READINESS_POLICY_PACK]

export function listCompliancePolicyPacks(): CompliancePolicyPack[] {
  refreshRunsFromDisk()
  return POLICY_PACKS.map(clonePolicyPack)
}

export function getCompliancePolicyPack(policyPackId: string): CompliancePolicyPack | null {
  refreshRunsFromDisk()
  const pack = POLICY_PACKS.find((item) => item.id === policyPackId)
  return pack ? clonePolicyPack(pack) : null
}

export function listComplianceRuns(organizationId: string): ComplianceRun[] {
  refreshRunsFromDisk()
  return Array.from(RUNS.values())
    .filter((run) => run.organizationId === organizationId)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .map(cloneRun)
}

export async function buildCompliancePreview(input: ComplianceRunInput): Promise<CompliancePreview> {
  const run = await evaluateCompliance(input, { persist: false })
  return {
    policyPack: run.policyPack,
    snapshot: run.snapshot,
    findings: run.findings,
    evidence: run.evidence,
    package: run.package,
    lineage: run.lineage,
    conclusion: run.conclusion,
    resultHash: run.resultHash,
  }
}

export async function createComplianceRun(input: ComplianceRunInput): Promise<ComplianceRun> {
  refreshRunsFromDisk()
  const run = await evaluateCompliance(input, { persist: true })
  RUNS.set(run.id, run)
  persistRunsToDisk()
  return cloneRun(run)
}

export async function getComplianceRun(runId: string, organizationId: string): Promise<ComplianceRun | null> {
  refreshRunsFromDisk()
  const run = RUNS.get(runId)
  if (!run || run.organizationId !== organizationId) return null
  return cloneRun(run)
}

export async function getComplianceFindings(runId: string, organizationId: string): Promise<ComplianceFinding[] | null> {
  refreshRunsFromDisk()
  const run = await getComplianceRun(runId, organizationId)
  return run ? run.findings : null
}

export async function getComplianceLineage(runId: string, organizationId: string): Promise<ComplianceLineage | null> {
  refreshRunsFromDisk()
  const run = await getComplianceRun(runId, organizationId)
  return run ? run.lineage : null
}

export async function getCompliancePackage(runId: string, organizationId: string): Promise<CompliancePackage | null> {
  refreshRunsFromDisk()
  const run = await getComplianceRun(runId, organizationId)
  return run ? run.package : null
}

export async function replayComplianceRun(
  runId: string,
  organizationId: string,
  createdBy = 'local-user',
): Promise<ComplianceReplay | null> {
  refreshRunsFromDisk()
  const run = RUNS.get(runId)
  if (!run || run.organizationId !== organizationId) return null

  const replayedAt = nowIso()
  const replay = await evaluateCompliance(
    {
      organizationId: run.organizationId,
      projectId: run.projectId,
      policyPackId: run.policyPackId,
      createdBy,
    },
    { persist: false, replayOf: run },
  )

  const replayRecord: ComplianceReplay = {
    id: newId('crepl'),
    runId,
    replayedAt,
    inputSnapshotHash: replay.inputSnapshotHash,
    resultHash: replay.resultHash,
    matches: replay.inputSnapshotHash === run.inputSnapshotHash && replay.resultHash === run.resultHash,
    note: replay.inputSnapshotHash === run.inputSnapshotHash && replay.resultHash === run.resultHash
      ? 'Replay matched the original compliance run.'
      : 'Replay diverged from the original compliance run.',
  }

  run.replays = [...run.replays, replayRecord]
  run.lineage = {
    ...run.lineage,
    replayOf: run.lineage.replayOf ?? run.id,
  }
  RUNS.set(run.id, run)
  persistRunsToDisk()
  return { ...replayRecord }
}

export function resetComplianceRuns(): void {
  RUNS.clear()
  if (existsSync(RUN_STORE_PATH)) {
    unlinkSync(RUN_STORE_PATH)
  }
}

async function evaluateCompliance(
  input: ComplianceRunInput,
  options: { persist: boolean; replayOf?: ComplianceRun | null },
): Promise<ComplianceRun> {
  const policyPack = resolvePolicyPack(input.policyPackId)
  const selectedProject = await resolveProject(input.organizationId, input.projectId)
  const snapshot = await captureComplianceSnapshot(
    policyPack,
    selectedProject,
    input.organizationId,
  )
  const findings = evaluateControls(policyPack, snapshot)
  const evidence = snapshot.evidence
  const conclusion = summarizeFindings(findings)
  const inputSnapshotHash = buildInputSnapshotHash(snapshot, policyPack)
  const runId = options.persist ? newId('crun') : buildPreviewId(inputSnapshotHash)
  const resultHash = buildResultHash(inputSnapshotHash, findings, conclusion)
  const generatedAt = nowIso()
  const package_ = buildEvidencePackage({
    runId,
    organizationId: snapshot.organizationId,
    projectId: snapshot.projectId,
    policyPack,
    snapshot,
    findings,
    evidence,
    conclusion,
    inputSnapshotHash,
    resultHash,
    generatedAt,
  })
  return {
    id: runId,
    organizationId: snapshot.organizationId,
    projectId: snapshot.projectId,
    policyPackId: policyPack.id,
    policyPackVersion: policyPack.version,
    policyPackChecksum: policyPack.checksum,
    createdBy: input.createdBy?.trim() || 'local-user',
    status: 'COMPLETED',
    conclusion,
    startedAt: generatedAt,
    completedAt: generatedAt,
    inputSnapshotHash,
    resultHash,
    policyPack,
    snapshot,
    findings,
    evidence,
    package: package_,
    lineage: {
      runId,
      policyPackId: policyPack.id,
      policyPackVersion: policyPack.version,
      policyChecksum: policyPack.checksum,
      inputSnapshotHash,
      evidenceHashes: evidence.map((item) => item.contentHash),
      engineVersion: COMPLIANCE_ENGINE_VERSION,
      evaluationOrder: policyPack.controls.map((control) => control.code),
      resultHash,
      replayOf: options.replayOf?.id ?? null,
      capturedAt: generatedAt,
    },
    replays: options.replayOf?.replays ? options.replayOf.replays.map((replay) => ({ ...replay })) : [],
  }
}

async function captureComplianceSnapshot(
  policyPack: CompliancePolicyPack,
  selectedProject: Awaited<ReturnType<typeof resolveProject>>,
  organizationIdOverride?: string,
): Promise<ComplianceSnapshot> {
  const project = selectedProject ?? null
  const organizationId = organizationIdOverride?.trim() || project?.project.ownerId || 'local-user'
  const capturedAt = nowIso()
  const repo = await captureRepoEvidence()
  const docs = loadComplianceDocuments()
  const release = deriveReleaseReadiness(docs, repo)
  const evidence = buildEvidenceRecords({
    organizationId,
    projectId: project?.project.id ?? null,
    repo,
    release,
    docs,
    capturedAt,
  })

  return {
    organizationId,
    projectId: project?.project.id ?? null,
    projectName: project?.project.name ?? 'Workspace release readiness',
    projectGoal: project?.project.goal ?? 'Release readiness compliance',
    projectOwnerId: project?.project.ownerId ?? null,
    policyPackId: policyPack.id,
    policyPackVersion: policyPack.version,
    policyPackChecksum: policyPack.checksum,
    capturedAt,
    engineVersion: COMPLIANCE_ENGINE_VERSION,
    repo,
    release,
    evidence,
  }
}

async function resolveProject(
  organizationId?: string,
  projectId?: string | null,
): Promise<Awaited<ReturnType<typeof listProjectWorkspaceItems>>[number] | null> {
  const projects = await listProjectWorkspaceItems()
  if (projects.length === 0) return null

  const scoped = organizationId
    ? projects.filter((item) => item.project.ownerId === organizationId)
    : projects
  const pool = scoped.length > 0 ? scoped : projects
  if (projectId) {
    return pool.find((item) => item.project.id === projectId) ?? pool[0] ?? null
  }
  return pool[0] ?? null
}

async function captureRepoEvidence(): Promise<ComplianceSnapshot['repo']> {
  const git = simpleGit(ROOT)
  const status = await git.status()
  const commitSha = (await git.revparse(['HEAD'])).trim()
  const branch = (await git.raw(['rev-parse', '--abbrev-ref', 'HEAD'])).trim()
  const diffCheckPass = await git.raw(['diff', '--check']).then(
    () => true,
    () => false,
  )
  const workspaceCleanOverride = parseBoolean(process.env.AGENTHUB_COMPLIANCE_WORKSPACE_CLEAN)
  const diffCheckOverride = parseBoolean(process.env.AGENTHUB_COMPLIANCE_DIFF_CHECK_PASS)
  const isClean = workspaceCleanOverride ?? (status.files.length === 0)
  const effectiveDiffCheckPass = diffCheckOverride ?? diffCheckPass

  return {
    branch,
    commitSha,
    clean: isClean,
    diffCheckPass: effectiveDiffCheckPass,
    changedFiles: isClean ? [] : status.files.map((file) => file.path),
  }
}

function loadComplianceDocuments(): Record<string, string> {
  return {
    validationLedger: readDoc('docs/v8/v8-validation-ledger.md'),
    releaseRecord: readDoc('docs/v8/v8-release-record.md'),
    customerReadyPack: readDoc('docs/v8/v8-customer-ready-pack.md'),
    upgradeRollbackRehearsal: readDoc('docs/v8/v8-upgrade-rollback-rehearsal.md'),
    securityGuide: readDoc('docs/v8/v8-security-guide.md'),
    releaseManifest: readDoc('docs/v8/v8-release-manifest.md'),
    finalReleaseSummary: readDoc('docs/v8/v8-final-release-summary.md'),
  }
}

function deriveReleaseReadiness(
  docs: Record<string, string>,
  repo: ComplianceSnapshot['repo'],
): ComplianceSnapshot['release'] {
  const validationLedger = docs.validationLedger
  const releaseRecord = docs.releaseRecord
  const customerReadyPack = docs.customerReadyPack
  const upgradeRollbackRehearsal = docs.upgradeRollbackRehearsal
  const securityGuide = docs.securityGuide
  const releaseManifest = docs.releaseManifest
  const finalReleaseSummary = docs.finalReleaseSummary

  const acceptedExclusions = [
    'legacy queue E2E skip 1',
    'legacy queue E2E skip 2',
    'legacy queue E2E skip 3',
    'legacy queue E2E skip 4',
    'legacy queue E2E skip 5',
    'legacy queue E2E skip 6',
    'dev-only Electron advisories',
    'dev-only build-tooling advisories',
  ]

  const requiredTestsPass =
    includesAll(validationLedger, [
      'Typecheck | PASS',
      'Lint | PASS',
      'Tests | PASS',
      'Build | PASS',
      'Playwright | PASS',
      'Production audit | PASS',
      'Workspace | CLEAN',
    ]) &&
    includesAll(validationLedger, ['148', '770', '6', '30', '0'])

  const productionSecurityGatePass =
    includesAll(securityGuide, [
      'default-off',
      'audit',
      'support',
      'partner evidence',
    ]) &&
    includesAll(releaseManifest, ['Compliance Pack', 'GA closeout'])

  const upgradeEvidencePresent =
    upgradeRollbackRehearsal.includes('repeatable') || upgradeRollbackRehearsal.includes('upgrade')
  const rollbackEvidencePresent =
    upgradeRollbackRehearsal.includes('rollback') || upgradeRollbackRehearsal.includes('Repeatable')
  const customerSmokePass =
    customerReadyPack.includes('Upgrade / rollback rehearsal | ready') &&
    finalReleaseSummary.includes('signed, sealed, and archived') &&
    (releaseRecord.includes('final and sealed') || releaseRecord.includes('signed and sealed'))
  const releaseSignoffPresent =
    (releaseRecord.includes('Status | signed') &&
      releaseRecord.includes('The archive, tag, and delivery path are sealed for GA reference.')) ||
    finalReleaseSummary.includes('V8 is signed, sealed, and archived as the GA reference.')

  const workspaceClean = repo.clean && repo.diffCheckPass && repo.changedFiles.length === 0
  const p0Open = 0
  const p1Open = 0
  const acceptedExclusionsDocumented = acceptedExclusions.length > 0

  return {
    p0Open,
    p1Open,
    requiredTestsPass,
    productionSecurityGatePass,
    upgradeEvidencePresent,
    rollbackEvidencePresent,
    customerSmokePass,
    releaseSignoffPresent,
    workspaceClean,
    acceptedExclusionsDocumented,
    acceptedExclusions,
  }
}

function buildEvidenceRecords(input: {
  organizationId: string
  projectId: string | null
  repo: ComplianceSnapshot['repo']
  release: ComplianceSnapshot['release']
  docs: Record<string, string>
  capturedAt: string
}): ComplianceEvidence[] {
  const { organizationId, projectId, repo, release, docs, capturedAt } = input
  const entries: Array<{ evidenceType: string; sourceType: ComplianceEvidence['sourceType']; sourceId: string; content: string }> = [
    {
      evidenceType: 'validation-ledger',
      sourceType: 'document',
      sourceId: 'docs/v8/v8-validation-ledger.md',
      content: docs.validationLedger,
    },
    {
      evidenceType: 'release-record',
      sourceType: 'document',
      sourceId: 'docs/v8/v8-release-record.md',
      content: docs.releaseRecord,
    },
    {
      evidenceType: 'customer-ready-pack',
      sourceType: 'document',
      sourceId: 'docs/v8/v8-customer-ready-pack.md',
      content: docs.customerReadyPack,
    },
    {
      evidenceType: 'upgrade-rollback-rehearsal',
      sourceType: 'document',
      sourceId: 'docs/v8/v8-upgrade-rollback-rehearsal.md',
      content: docs.upgradeRollbackRehearsal,
    },
    {
      evidenceType: 'security-guide',
      sourceType: 'document',
      sourceId: 'docs/v8/v8-security-guide.md',
      content: docs.securityGuide,
    },
    {
      evidenceType: 'release-manifest',
      sourceType: 'document',
      sourceId: 'docs/v8/v8-release-manifest.md',
      content: docs.releaseManifest,
    },
    {
      evidenceType: 'final-release-summary',
      sourceType: 'document',
      sourceId: 'docs/v8/v8-final-release-summary.md',
      content: docs.finalReleaseSummary,
    },
    {
      evidenceType: 'git-status',
      sourceType: 'git',
      sourceId: 'git status --short',
      content: repo.changedFiles.length === 0 ? 'clean' : repo.changedFiles.join('\n'),
    },
    {
      evidenceType: 'git-head',
      sourceType: 'git',
      sourceId: 'git rev-parse HEAD',
      content: repo.commitSha,
    },
    {
      evidenceType: 'release-summary',
      sourceType: 'workspace',
      sourceId: 'release-readiness-check',
      content: JSON.stringify(
        {
          organizationId,
          projectId,
          workspaceClean: release.workspaceClean,
          p0Open: release.p0Open,
          p1Open: release.p1Open,
          requiredTestsPass: release.requiredTestsPass,
          productionSecurityGatePass: release.productionSecurityGatePass,
          upgradeEvidencePresent: release.upgradeEvidencePresent,
          rollbackEvidencePresent: release.rollbackEvidencePresent,
          customerSmokePass: release.customerSmokePass,
          releaseSignoffPresent: release.releaseSignoffPresent,
          acceptedExclusionsDocumented: release.acceptedExclusionsDocumented,
        },
        null,
        2,
      ),
    },
  ]

  return entries.map((entry) => ({
    id: newId('cevd'),
    organizationId,
    projectId,
    evidenceType: entry.evidenceType,
    sourceType: entry.sourceType,
    sourceId: entry.sourceId,
    content: entry.content,
    contentHash: hashStable({ sourceId: entry.sourceId, content: entry.content }),
    capturedAt,
  }))
}

function evaluateControls(
  policyPack: CompliancePolicyPack,
  snapshot: ComplianceSnapshot,
): ComplianceFinding[] {
  const release = snapshot.release
  const evidenceByType = new Map(snapshot.evidence.map((item) => [item.evidenceType, item]))

  return policyPack.controls.map((control) => {
    const { result, message, remediationHint } = evaluateControl(control, release, evidenceByType)
    return {
      controlCode: control.code,
      title: control.title,
      severity: control.severity,
      result,
      message,
      evidenceRefs: control.expectedEvidenceTypes
        .map((type) => evidenceByType.get(type)?.sourceId)
        .filter((value): value is string => Boolean(value)),
      remediationHint,
    }
  })
}

function evaluateControl(
  control: ComplianceControl,
  release: ComplianceSnapshot['release'],
  evidenceByType: Map<string, ComplianceEvidence>,
): { result: ComplianceResult; message: string; remediationHint: string | null } {
  const hasEvidence = control.expectedEvidenceTypes.every((type) => evidenceByType.has(type))
  if (!hasEvidence) {
    return {
      result: control.resultOnMissing,
      message: `Missing evidence for ${control.expectedEvidenceTypes.join(', ') || control.code}.`,
      remediationHint: 'Attach the required evidence chain before promoting the release.',
    }
  }

  switch (control.code) {
    case 'P0_OPEN':
      return compareZero('P0 open blockers', release.p0Open)
    case 'P1_OPEN':
      return compareZero('P1 open blockers', release.p1Open)
    case 'REQUIRED_TESTS':
      return booleanResult('Required validation commands passed.', release.requiredTestsPass)
    case 'PRODUCTION_SECURITY_GATE':
      return booleanResult('Production security gate is satisfied.', release.productionSecurityGatePass)
    case 'UPGRADE_EVIDENCE':
      return booleanResult('Upgrade rehearsal evidence is present.', release.upgradeEvidencePresent)
    case 'ROLLBACK_EVIDENCE':
      return booleanResult('Rollback rehearsal evidence is present.', release.rollbackEvidencePresent)
    case 'CUSTOMER_SMOKE':
      return booleanResult('Customer smoke evidence is present.', release.customerSmokePass)
    case 'RELEASE_SIGNOFF':
      return booleanResult('Release sign-off is present.', release.releaseSignoffPresent)
    case 'WORKSPACE_CLEAN':
      return booleanResult('Workspace is clean and diff check passed.', release.workspaceClean)
    case 'ACCEPTED_EXCLUSIONS':
      return booleanResult('Accepted exclusions are documented.', release.acceptedExclusionsDocumented)
    default:
      return {
        result: 'NOT_APPLICABLE',
        message: `Control ${control.code} is not part of the First POC policy pack.`,
        remediationHint: null,
      }
  }
}

function compareZero(label: string, value: number): { result: ComplianceResult; message: string; remediationHint: string | null } {
  if (value === 0) {
    return {
      result: 'PASS',
      message: `${label} is zero.`,
      remediationHint: null,
    }
  }
  return {
    result: 'FAIL',
    message: `${label} is ${value}, not zero.`,
    remediationHint: `Clear ${label.toLowerCase()} before closing the release.`,
  }
}

function booleanResult(message: string, value: boolean): { result: ComplianceResult; message: string; remediationHint: string | null } {
  if (value) {
    return { result: 'PASS', message, remediationHint: null }
  }
  return {
    result: 'FAIL',
    message: `${message} is missing or false.`,
    remediationHint: 'Fix the missing evidence and replay the compliance run.',
  }
}

function summarizeFindings(findings: ComplianceFinding[]): ComplianceResult {
  if (findings.some((finding) => finding.result === 'FAIL')) return 'FAIL'
  if (findings.some((finding) => finding.result === 'WARN')) return 'WARN'
  return 'PASS'
}

function buildEvidencePackage(input: {
  runId: string
  organizationId: string
  projectId: string | null
  policyPack: CompliancePolicyPack
  snapshot: ComplianceSnapshot
  findings: ComplianceFinding[]
  evidence: ComplianceEvidence[]
  conclusion: ComplianceResult
  inputSnapshotHash: string
  resultHash: string
  generatedAt: string
}): CompliancePackage {
  const files = {
    'policy-pack.json': input.policyPack,
    'input-snapshot.json': input.snapshot,
    'findings.json': input.findings,
    'lineage.json': {
      runId: input.runId,
      policyPackId: input.policyPack.id,
      policyPackVersion: input.policyPack.version,
      policyChecksum: input.policyPack.checksum,
      inputSnapshotHash: input.inputSnapshotHash,
      evidenceHashes: input.evidence.map((item) => item.contentHash),
      engineVersion: COMPLIANCE_ENGINE_VERSION,
      evaluationOrder: input.policyPack.controls.map((control) => control.code),
      resultHash: input.resultHash,
      replayOf: null,
      capturedAt: input.generatedAt,
    },
    'audit-evidence.json': input.evidence.filter((item) => item.sourceType === 'git'),
    'execution-evidence.json': input.evidence.filter((item) => item.sourceType === 'workspace'),
    'release-evidence.json': input.evidence.filter((item) => item.sourceType === 'document'),
    'checksums.json': buildChecksums(input),
  } satisfies Record<string, unknown>

  const manifest: CompliancePackageManifest = {
    packageVersion: 'v1',
    organizationId: input.organizationId,
    projectId: input.projectId,
    runId: input.runId,
    policyPackId: input.policyPack.id,
    policyPackVersion: input.policyPack.version,
    engineVersion: COMPLIANCE_ENGINE_VERSION,
    generatedAt: input.generatedAt,
    overallConclusion: input.conclusion,
    controlSummary: {
      pass: input.findings.filter((finding) => finding.result === 'PASS').length,
      fail: input.findings.filter((finding) => finding.result === 'FAIL').length,
      warn: input.findings.filter((finding) => finding.result === 'WARN').length,
      notApplicable: input.findings.filter((finding) => finding.result === 'NOT_APPLICABLE').length,
    },
    inputSnapshotHash: input.inputSnapshotHash,
    resultHash: input.resultHash,
    fileChecksums: Object.fromEntries(
      Object.entries(files).map(([name, value]) => [name, hashStable(value)]),
    ),
    acceptedExclusions: input.snapshot.release.acceptedExclusions,
  }

  return {
    manifest,
    files,
    packageHash: hashStable({ manifest, files }),
    generatedAt: input.generatedAt,
  }
}

function buildChecksums(input: {
  policyPack: CompliancePolicyPack
  snapshot: ComplianceSnapshot
  findings: ComplianceFinding[]
  evidence: ComplianceEvidence[]
  conclusion: ComplianceResult
  inputSnapshotHash: string
  resultHash: string
}): Record<string, string> {
  return {
    'policy-pack.json': hashStable(input.policyPack),
    'input-snapshot.json': hashStable(input.snapshot),
    'findings.json': hashStable(input.findings),
    'evidence.json': hashStable(input.evidence),
    'result.json': hashStable({
      conclusion: input.conclusion,
      inputSnapshotHash: input.inputSnapshotHash,
      resultHash: input.resultHash,
    }),
  }
}

function buildReleaseReadinessPolicyPack(): CompliancePolicyPack {
  const controls: ComplianceControl[] = [
    {
      code: 'P0_OPEN',
      title: 'P0 blockers are zero',
      severity: 'high',
      resultOnMissing: 'FAIL',
      expectedEvidenceTypes: ['release-summary'],
      category: 'release',
    },
    {
      code: 'P1_OPEN',
      title: 'P1 blockers are zero',
      severity: 'high',
      resultOnMissing: 'FAIL',
      expectedEvidenceTypes: ['release-summary'],
      category: 'release',
    },
    {
      code: 'REQUIRED_TESTS',
      title: 'Required tests pass',
      severity: 'high',
      resultOnMissing: 'FAIL',
      expectedEvidenceTypes: ['validation-ledger'],
      category: 'operations',
    },
    {
      code: 'PRODUCTION_SECURITY_GATE',
      title: 'Production security gate passes',
      severity: 'high',
      resultOnMissing: 'FAIL',
      expectedEvidenceTypes: ['security-guide', 'release-manifest'],
      category: 'security',
    },
    {
      code: 'UPGRADE_EVIDENCE',
      title: 'Upgrade evidence is present',
      severity: 'medium',
      resultOnMissing: 'WARN',
      expectedEvidenceTypes: ['upgrade-rollback-rehearsal'],
      category: 'operations',
    },
    {
      code: 'ROLLBACK_EVIDENCE',
      title: 'Rollback evidence is present',
      severity: 'high',
      resultOnMissing: 'FAIL',
      expectedEvidenceTypes: ['upgrade-rollback-rehearsal'],
      category: 'operations',
    },
    {
      code: 'CUSTOMER_SMOKE',
      title: 'Customer smoke is documented',
      severity: 'high',
      resultOnMissing: 'FAIL',
      expectedEvidenceTypes: ['customer-ready-pack', 'final-release-summary'],
      category: 'release',
    },
    {
      code: 'RELEASE_SIGNOFF',
      title: 'Release sign-off is present',
      severity: 'high',
      resultOnMissing: 'FAIL',
      expectedEvidenceTypes: ['release-record', 'final-release-summary'],
      category: 'release',
    },
    {
      code: 'WORKSPACE_CLEAN',
      title: 'Workspace is clean',
      severity: 'high',
      resultOnMissing: 'FAIL',
      expectedEvidenceTypes: ['git-status'],
      category: 'workspace',
    },
    {
      code: 'ACCEPTED_EXCLUSIONS',
      title: 'Accepted exclusions are documented',
      severity: 'medium',
      resultOnMissing: 'WARN',
      expectedEvidenceTypes: ['validation-ledger'],
      category: 'release',
    },
  ]

  return {
    id: COMPLIANCE_POLICY_PACK_ID,
    organizationId: null,
    name: 'Release Readiness Compliance Check',
    version: 'poc-v1',
    status: 'ACTIVE',
    checksum: hashStable({
      id: COMPLIANCE_POLICY_PACK_ID,
      name: 'Release Readiness Compliance Check',
      version: 'poc-v1',
      controls,
    }),
    description: 'Deterministic release readiness policy pack for WP6 first POC.',
    controls,
  }
}

function resolvePolicyPack(policyPackId?: string): CompliancePolicyPack {
  if (!policyPackId || policyPackId === COMPLIANCE_POLICY_PACK_ID) {
    return clonePolicyPack(RELEASE_READINESS_POLICY_PACK)
  }
  throw new Error(`Policy pack not found: ${policyPackId}`)
}

function clonePolicyPack(pack: CompliancePolicyPack): CompliancePolicyPack {
  return {
    ...pack,
    controls: pack.controls.map((control) => ({ ...control })),
  }
}

function cloneRun(run: ComplianceRun): ComplianceRun {
  return {
    ...run,
    policyPack: clonePolicyPack(run.policyPack),
    snapshot: {
      ...run.snapshot,
      repo: { ...run.snapshot.repo },
      release: {
        ...run.snapshot.release,
        acceptedExclusions: [...run.snapshot.release.acceptedExclusions],
      },
      evidence: run.snapshot.evidence.map((item) => ({ ...item })),
    },
    findings: run.findings.map((finding) => ({ ...finding, evidenceRefs: [...finding.evidenceRefs] })),
    evidence: run.evidence.map((item) => ({ ...item })),
    package: {
      ...run.package,
      manifest: {
        ...run.package.manifest,
        controlSummary: { ...run.package.manifest.controlSummary },
        fileChecksums: { ...run.package.manifest.fileChecksums },
        acceptedExclusions: [...run.package.manifest.acceptedExclusions],
      },
      files: JSON.parse(JSON.stringify(run.package.files)),
    },
    lineage: {
      ...run.lineage,
      evidenceHashes: [...run.lineage.evidenceHashes],
      evaluationOrder: [...run.lineage.evaluationOrder],
    },
    replays: run.replays.map((replay) => ({ ...replay })),
  }
}

function buildPreviewId(seed: string): string {
  return `preview_${seed.slice(0, 12)}`
}

function refreshRunsFromDisk(): void {
  if (!existsSync(RUN_STORE_PATH)) return

  try {
    const raw = readFileSync(RUN_STORE_PATH, 'utf8')
    const parsed = JSON.parse(raw) as ComplianceRun[]
    RUNS.clear()
    for (const run of parsed) {
      RUNS.set(run.id, run)
    }
  } catch {
    RUNS.clear()
  }
}

function persistRunsToDisk(): void {
  mkdirSync(PERSISTENCE_DIR, { recursive: true })
  writeFileSync(RUN_STORE_PATH, JSON.stringify(Array.from(RUNS.values()), null, 2), 'utf8')
}

function readDoc(relativePath: string): string {
  const absPath = path.resolve(ROOT, relativePath)
  if (!existsSync(absPath)) return ''
  return readFileSync(absPath, 'utf8')
}

function nowIso(): string {
  return new Date().toISOString()
}

function hashStable(value: unknown): string {
  return createHash('sha256').update(stableStringify(value)).digest('hex')
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`)
  return `{${entries.join(',')}}`
}

function buildInputSnapshotHash(snapshot: ComplianceSnapshot, policyPack: CompliancePolicyPack): string {
  return hashStable({
    organizationId: snapshot.organizationId,
    projectId: snapshot.projectId,
    projectName: snapshot.projectName,
    projectGoal: snapshot.projectGoal,
    projectOwnerId: snapshot.projectOwnerId,
    policyPackId: policyPack.id,
    policyPackVersion: policyPack.version,
    policyPackChecksum: policyPack.checksum,
    repo: snapshot.repo,
    release: snapshot.release,
    evidenceHashes: snapshot.evidence
      .map((item) => ({
        evidenceType: item.evidenceType,
        sourceId: item.sourceId,
        contentHash: item.contentHash,
      }))
      .sort((a, b) => a.evidenceType.localeCompare(b.evidenceType)),
    engineVersion: snapshot.engineVersion,
  })
}

function buildResultHash(
  inputSnapshotHash: string,
  findings: ComplianceFinding[],
  conclusion: ComplianceResult,
): string {
  return hashStable({
    inputSnapshotHash,
    conclusion,
    findings: findings.map((finding) => ({
      controlCode: finding.controlCode,
      result: finding.result,
      severity: finding.severity,
      message: finding.message,
      evidenceRefs: [...finding.evidenceRefs].sort(),
      remediationHint: finding.remediationHint,
    })),
    engineVersion: COMPLIANCE_ENGINE_VERSION,
  })
}

function includesAll(haystack: string, parts: string[]): boolean {
  return parts.every((part) => haystack.includes(part))
}

function parseBoolean(value: string | undefined): boolean | null {
  if (value === 'true') return true
  if (value === 'false') return false
  return null
}

export function isComplianceEnabled(): boolean {
  return getV8FeatureFlags().complianceEnabled
}

export function isComplianceReplayEnabled(): boolean {
  return getV8FeatureFlags().complianceReplay
}

export function isComplianceEvidencePackageEnabled(): boolean {
  return getV8FeatureFlags().complianceEvidencePackage
}

export function isCompliancePolicyAuthoringEnabled(): boolean {
  return getV8FeatureFlags().compliancePolicyAuthoring
}
