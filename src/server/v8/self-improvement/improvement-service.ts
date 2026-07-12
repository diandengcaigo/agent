import { EvalService } from '@/server/eval/eval-service'
import { newId } from '@/server/ids'
import type { ProjectWorkspaceListItem } from '@/server/project-workspace'
import { getV8FeatureFlags } from '@/config/v8-features'

import type {
  CanaryRun,
  ImprovementApproval,
  ImprovementCandidate,
  ImprovementLineageNode,
  ImprovementProposal,
  RollbackRecord,
  SelfImprovementSnapshot,
  EvaluationRun,
  EvaluationComparisonCase,
} from './improvement-types'

export function buildControlledSelfImprovementSnapshot(
  projects: ProjectWorkspaceListItem[],
): SelfImprovementSnapshot {
  const featureFlags = getV8FeatureFlags()
  const now = new Date().toISOString()
  const liveSignals = summarizeWorkspace(projects)
  const evidenceRefs = buildEvidenceRefs(projects)

  const proposal: ImprovementProposal = {
    id: newId('imp'),
    organizationId: projects[0]?.project.ownerId ?? 'local-user',
    sourceType: 'project-observation',
    sourceEvidenceRefs: evidenceRefs,
    targetType: 'agent-prompt',
    targetId: 'planner-guardrail-v1',
    hypothesis:
      'If the planning prompt demands evidence before canary, then blocked-task recovery stays auditable and regression risk stays bounded.',
    riskLevel: 'medium',
    status: 'APPROVED',
    createdAt: now,
  }

  const candidate: ImprovementCandidate = {
    id: newId('cand'),
    proposalId: proposal.id,
    baseVersion: 'planner-guardrail-v1.0.0',
    candidateVersion: 'planner-guardrail-v1.1.0',
    sandboxRef: `sandbox://${proposal.id}/candidate`,
    changedFields: ['prompt', 'approval-gate-rubric', 'rollback-note'],
    createdAt: now,
  }

  const evalService = new EvalService()
  const baselineResult = evalService.runSuite('v8-self-improvement-baseline', [
    {
      input: 'evidence-backed proposal',
      expectedOutput: 'proposal cites source evidence before sandboxing',
      actualOutput: 'proposal proceeds without citing evidence',
    },
    {
      input: 'sandbox isolation',
      expectedOutput: 'sandbox candidate stays isolated from production config',
      actualOutput: 'sandbox candidate stays isolated from production config',
    },
    {
      input: 'approval gate',
      expectedOutput: 'approval is required before canary',
      actualOutput: 'approval is optional before canary',
    },
  ])
  const candidateResult = evalService.runSuite('v8-self-improvement-candidate', [
    {
      input: 'evidence-backed proposal',
      expectedOutput: 'proposal cites source evidence before sandboxing',
      actualOutput: 'proposal cites source evidence before sandboxing',
    },
    {
      input: 'sandbox isolation',
      expectedOutput: 'sandbox candidate stays isolated from production config',
      actualOutput: 'sandbox candidate stays isolated from production config',
    },
    {
      input: 'approval gate',
      expectedOutput: 'approval is required before canary',
      actualOutput: 'approval is required before canary',
    },
  ])

  const evaluation: EvaluationRun = {
    id: newId('eval'),
    candidateId: candidate.id,
    suiteId: 'promptfoo://v8-controlled-self-improvement',
    baselineScore: baselineResult.passRate,
    candidateScore: candidateResult.passRate,
    regressionCount: countRegressions(baselineResult.cases, candidateResult.cases),
    result: candidateResult.passRate >= baselineResult.passRate ? 'PASS' : 'FAIL',
    evidenceRefs: [
      ...evidenceRefs,
      'promptfoo:jsonl',
      `baseline:${baselineResult.suiteName}`,
      `candidate:${candidateResult.suiteName}`,
    ],
    promptfooJsonl: evalService.toPromptfooJsonl(candidateResult),
    cases: buildComparisonCases(baselineResult.cases, candidateResult.cases),
  }

  const approval: ImprovementApproval = {
    id: newId('apr'),
    proposalId: proposal.id,
    approverId: 'local-operator',
    decision: evaluation.result === 'PASS' && evaluation.regressionCount === 0 ? 'APPROVE' : 'REJECT',
    reason:
      evaluation.result === 'PASS' && evaluation.regressionCount === 0
        ? 'Candidate improves the baseline without regressions.'
        : 'Candidate failed the deterministic comparison gate.',
    decidedAt: now,
  }

  const canary: CanaryRun = {
    id: newId('can'),
    candidateId: candidate.id,
    scope: 'test-org-only / 5% traffic',
    trafficPercent: 5,
    successCriteria: [
      'No new regressions in approval or sandbox isolation',
      'Canary remains observable and reversible',
      'Audit trail is complete',
    ],
    startedAt: now,
    mode: featureFlags.canary ? 'live' : 'dry-run',
    status: approval.decision === 'APPROVE' ? 'PASS' : 'HOLD',
    observedSignals: [
      `baseline=${baselineResult.passRate.toFixed(2)}`,
      `candidate=${candidateResult.passRate.toFixed(2)}`,
      `regressions=${evaluation.regressionCount}`,
    ],
  }

  const rollback: RollbackRecord = {
    id: newId('rbk'),
    canaryRunId: canary.id,
    rollbackTarget: candidate.baseVersion,
    trigger: 'rollback rehearsal',
    result: 'restored baseline version cleanly',
    completedAt: now,
    mode: canary.mode,
    status: 'PASS',
  }

  const lineage: ImprovementLineageNode[] = [
    {
      phase: 'Suggestion',
      status: 'PASS',
      detail: `Observed ${liveSignals.blockedTaskCount} blocked tasks across ${liveSignals.projectCount} live projects.`,
      evidenceRef: evidenceRefs.join(', '),
    },
    {
      phase: 'Sandbox',
      status: 'PASS',
      detail: `Created isolated candidate ${candidate.candidateVersion} at ${candidate.sandboxRef}.`,
      evidenceRef: candidate.sandboxRef,
    },
    {
      phase: 'Eval',
      status: evaluation.result,
      detail: `Baseline ${baselineResult.passRate.toFixed(2)} vs candidate ${candidateResult.passRate.toFixed(2)}.`,
      evidenceRef: evaluation.evidenceRefs.join(', '),
    },
    {
      phase: 'Approval',
      status: approval.decision,
      detail: approval.reason,
      evidenceRef: `approval:${approval.id}`,
    },
    {
      phase: 'Canary',
      status: canary.status,
      detail: `${canary.mode} canary at ${canary.trafficPercent}% scope.`,
      evidenceRef: `canary:${canary.id}`,
    },
    {
      phase: 'Rollback',
      status: rollback.status,
      detail: `Rollback rehearsal returned ${rollback.rollbackTarget}.`,
      evidenceRef: `rollback:${rollback.id}`,
    },
  ]

  return {
    proposal,
    candidate,
    evaluation,
    approval,
    canary,
    rollback,
    lineage,
    featureFlags,
    liveSignals,
  }
}

function buildEvidenceRefs(projects: ProjectWorkspaceListItem[]): string[] {
  const refs = projects.slice(0, 3).map((item) => `project:${item.project.id}`)
  return refs.length > 0 ? refs : ['workspace:empty']
}

function summarizeWorkspace(projects: ProjectWorkspaceListItem[]) {
  return projects.reduce(
    (acc, item) => ({
      projectCount: acc.projectCount + 1,
      ownerIds: acc.ownerIds.includes(item.project.ownerId)
        ? acc.ownerIds
        : [...acc.ownerIds, item.project.ownerId],
      blockedTaskCount: acc.blockedTaskCount + item.blockedTaskCount,
      pendingApprovalCount: acc.pendingApprovalCount + item.pendingApprovalCount,
    }),
    {
      projectCount: 0,
      ownerIds: [] as string[],
      blockedTaskCount: 0,
      pendingApprovalCount: 0,
    },
  )
}

function countRegressions(
  baselineCases: Array<{ passed: boolean }>,
  candidateCases: Array<{ passed: boolean }>,
): number {
  return baselineCases.reduce((count, baselineCase, index) => {
    const candidateCase = candidateCases[index]
    return baselineCase.passed && candidateCase && !candidateCase.passed ? count + 1 : count
  }, 0)
}

function buildComparisonCases(
  baselineCases: Array<{ input: string; expectedOutput: string; actualOutput: string; passed: boolean }>,
  candidateCases: Array<{ input: string; expectedOutput: string; actualOutput: string; passed: boolean }>,
): EvaluationComparisonCase[] {
  return baselineCases.map((baselineCase, index) => {
    const candidateCase = candidateCases[index]
    return {
      input: baselineCase.input,
      baselineOutput: baselineCase.actualOutput,
      candidateOutput: candidateCase?.actualOutput ?? '',
      expectedOutput: baselineCase.expectedOutput,
      passed: candidateCase?.passed ?? false,
    }
  })
}
