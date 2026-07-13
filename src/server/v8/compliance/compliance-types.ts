export type ComplianceResult = 'PASS' | 'FAIL' | 'WARN' | 'NOT_APPLICABLE'
export type ComplianceRunStatus = 'DRAFT' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'ARCHIVED'
export type ComplianceSeverity = 'low' | 'medium' | 'high'
export type ComplianceRole = 'viewer' | 'member' | 'admin' | 'owner'

export interface CompliancePolicyPack {
  id: string
  organizationId: string | null
  name: string
  version: string
  status: 'ACTIVE' | 'ARCHIVED'
  checksum: string
  description: string
  controls: ComplianceControl[]
}

export interface ComplianceControl {
  code: string
  title: string
  severity: ComplianceSeverity
  resultOnMissing: ComplianceResult
  expectedEvidenceTypes: string[]
  category: 'release' | 'security' | 'operations' | 'workspace'
}

export interface ComplianceEvidence {
  id: string
  organizationId: string
  projectId: string | null
  evidenceType: string
  sourceType: 'document' | 'git' | 'workspace' | 'project'
  sourceId: string
  content: string
  contentHash: string
  capturedAt: string
}

export interface ComplianceFinding {
  controlCode: string
  title: string
  severity: ComplianceSeverity
  result: ComplianceResult
  message: string
  evidenceRefs: string[]
  remediationHint: string | null
}

export interface ComplianceLineage {
  runId: string
  policyPackId: string
  policyPackVersion: string
  policyChecksum: string
  inputSnapshotHash: string
  evidenceHashes: string[]
  engineVersion: string
  evaluationOrder: string[]
  resultHash: string
  replayOf: string | null
  capturedAt: string
}

export interface CompliancePackageManifest {
  packageVersion: string
  organizationId: string
  projectId: string | null
  runId: string
  policyPackId: string
  policyPackVersion: string
  engineVersion: string
  generatedAt: string
  overallConclusion: ComplianceResult
  controlSummary: {
    pass: number
    fail: number
    warn: number
    notApplicable: number
  }
  inputSnapshotHash: string
  resultHash: string
  fileChecksums: Record<string, string>
  acceptedExclusions: string[]
}

export interface CompliancePackage {
  manifest: CompliancePackageManifest
  files: Record<string, unknown>
  packageHash: string
  generatedAt: string
}

export interface ComplianceRun {
  id: string
  organizationId: string
  projectId: string | null
  policyPackId: string
  policyPackVersion: string
  policyPackChecksum: string
  createdBy: string
  status: ComplianceRunStatus
  conclusion: ComplianceResult
  startedAt: string
  completedAt: string
  inputSnapshotHash: string
  resultHash: string
  policyPack: CompliancePolicyPack
  snapshot: ComplianceSnapshot
  findings: ComplianceFinding[]
  evidence: ComplianceEvidence[]
  package: CompliancePackage
  lineage: ComplianceLineage
  replays: ComplianceReplay[]
}

export interface ComplianceReplay {
  id: string
  runId: string
  replayedAt: string
  inputSnapshotHash: string
  resultHash: string
  matches: boolean
  note: string
}

export interface ComplianceSnapshot {
  organizationId: string
  projectId: string | null
  projectName: string
  projectGoal: string
  projectOwnerId: string | null
  policyPackId: string
  policyPackVersion: string
  policyPackChecksum: string
  capturedAt: string
  engineVersion: string
  repo: {
    branch: string
    commitSha: string
    clean: boolean
    diffCheckPass: boolean
    changedFiles: string[]
  }
  release: {
    p0Open: number
    p1Open: number
    requiredTestsPass: boolean
    productionSecurityGatePass: boolean
    upgradeEvidencePresent: boolean
    rollbackEvidencePresent: boolean
    customerSmokePass: boolean
    releaseSignoffPresent: boolean
    workspaceClean: boolean
    acceptedExclusionsDocumented: boolean
    acceptedExclusions: string[]
  }
  evidence: ComplianceEvidence[]
}

export interface ComplianceRunInput {
  organizationId?: string
  projectId?: string | null
  policyPackId?: string
  createdBy?: string
}

export interface CompliancePreview {
  policyPack: CompliancePolicyPack
  snapshot: ComplianceSnapshot
  findings: ComplianceFinding[]
  evidence: ComplianceEvidence[]
  package: CompliancePackage
  lineage: ComplianceLineage
  conclusion: ComplianceResult
  resultHash: string
}
