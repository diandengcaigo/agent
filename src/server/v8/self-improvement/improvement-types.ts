export type ImprovementSourceType = 'project-observation' | 'failure-trace' | 'support-bundle'
export type ImprovementTargetType = 'agent-prompt' | 'skill-config' | 'policy-rubric'
export type ImprovementRiskLevel = 'low' | 'medium' | 'high'

export type ImprovementStatus =
  | 'DRAFT'
  | 'SANDBOXED'
  | 'EVALUATING'
  | 'EVAL_PASSED'
  | 'AWAITING_APPROVAL'
  | 'APPROVED'
  | 'CANARY'
  | 'PROMOTED'
  | 'REJECTED'
  | 'FAILED'
  | 'ROLLED_BACK'

export type DecisionStatus = 'APPROVE' | 'REJECT'
export type CanaryMode = 'dry-run' | 'live'
export type CanaryStatus = 'PASS' | 'HOLD' | 'ROLLED_BACK'
export type RollbackStatus = 'PASS' | 'HOLD'
export type EvalResultStatus = 'PASS' | 'FAIL'

export interface ImprovementProposal {
  id: string
  organizationId: string
  sourceType: ImprovementSourceType
  sourceEvidenceRefs: string[]
  targetType: ImprovementTargetType
  targetId: string
  hypothesis: string
  riskLevel: ImprovementRiskLevel
  status: ImprovementStatus
  createdAt: string
}

export interface ImprovementCandidate {
  id: string
  proposalId: string
  baseVersion: string
  candidateVersion: string
  sandboxRef: string
  changedFields: string[]
  createdAt: string
}

export interface EvaluationRun {
  id: string
  candidateId: string
  suiteId: string
  baselineScore: number
  candidateScore: number
  regressionCount: number
  result: EvalResultStatus
  evidenceRefs: string[]
  promptfooJsonl: string
  cases: EvaluationComparisonCase[]
}

export interface EvaluationComparisonCase {
  input: string
  baselineOutput: string
  candidateOutput: string
  expectedOutput: string
  passed: boolean
}

export interface ImprovementApproval {
  id: string
  proposalId: string
  approverId: string
  decision: DecisionStatus
  reason: string
  decidedAt: string
}

export interface CanaryRun {
  id: string
  candidateId: string
  scope: string
  trafficPercent: number
  successCriteria: string[]
  startedAt: string
  mode: CanaryMode
  status: CanaryStatus
  observedSignals: string[]
}

export interface RollbackRecord {
  id: string
  canaryRunId: string
  rollbackTarget: string
  trigger: string
  result: string
  completedAt: string
  mode: CanaryMode
  status: RollbackStatus
}

export interface ImprovementLineageNode {
  phase: string
  status: string
  detail: string
  evidenceRef: string
}

export interface SelfImprovementSnapshot {
  proposal: ImprovementProposal
  candidate: ImprovementCandidate
  evaluation: EvaluationRun
  approval: ImprovementApproval
  canary: CanaryRun
  rollback: RollbackRecord
  lineage: ImprovementLineageNode[]
  featureFlags: {
    selfImprovement: boolean
    evaluation: boolean
    canary: boolean
    temporalPoc: boolean
  }
  liveSignals: {
    projectCount: number
    ownerIds: string[]
    blockedTaskCount: number
    pendingApprovalCount: number
  }
}
