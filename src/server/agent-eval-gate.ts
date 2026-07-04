import { evaluateTaskResultReport, readTaskResultReportFromToolResult } from '@/server/task-result-report'
import type { DispatchPlanItem, TaskResultReport } from '@/shared/types'
import type { RunToolEvidence } from '@/server/dispatch-run-evidence'

export type AgentEvalGateStatus = 'pass' | 'warn' | 'fail' | 'n/a'

export interface AgentEvalGateCheck {
  id: string
  title: string
  target: string
  status: AgentEvalGateStatus
  current: string
  evidence: string[]
}

export interface AgentEvalGateSummary {
  totalCases: number
  passedCases: number
  failedCases: number
  checks: AgentEvalGateCheck[]
  evidence: string[]
}

export interface VerificationIndependenceSummary {
  totalSources: number
  independentSources: number
  correlatedSignals: number
  correlationScore: number
  degraded: boolean
  checks: AgentEvalGateCheck[]
}

const EVAL_PLAN: DispatchPlanItem = {
  id: 'eval-task-1',
  agentId: 'ag_eval',
  task: 'Review the PAAC agent execution evidence.',
  taskKind: 'review',
  acceptanceCriteria: ['Checks PRD alignment', 'Mentions rollout evidence'],
}

const CODE_EVAL_PLAN: DispatchPlanItem = {
  id: 'eval-task-2',
  agentId: 'ag_eval',
  task: 'Implement the PAAC agent evaluation helper.',
  taskKind: 'code',
  requiredCommands: [{ command: 'pnpm test src/server/agent-eval-gate.test.ts' }],
}

const PASSING_REPORT: TaskResultReport = {
  status: 'complete',
  summary: 'Reviewed the implementation and confirmed rollout evidence.',
  acceptanceResults: [
    {
      criterion: 'Checks PRD alignment',
      passed: true,
      evidence: 'The implementation stays within the approved PAAC scope.',
    },
    {
      criterion: 'Mentions rollout evidence',
      passed: true,
      evidence: 'The report references validation and management evidence.',
    },
  ],
}

const BLOCKED_REPORT: TaskResultReport = {
  status: 'blocked',
  summary: 'Missing the required verification evidence.',
  blockers: ['No runnable verification command was recorded.'],
}

export function getAgentEvalGateSummary(): AgentEvalGateSummary {
  const directReport = readTaskResultReportFromToolResult(PASSING_REPORT)
  const wrappedReport = readTaskResultReportFromToolResult([
    { type: 'text', text: JSON.stringify(PASSING_REPORT) },
  ])
  const independentEvidence: RunToolEvidence = {
    fileWrites: [
      {
        path: 'src/server/agent-eval-gate.ts',
        absolutePath: `${process.cwd().replace(/\\/g, '/')}/src/server/agent-eval-gate.ts`,
        bytes: 1024,
        applied: 'auto',
      },
    ],
    commands: [
      {
        command: 'pnpm test src/server/agent-eval-gate.test.ts',
        cwd: process.cwd(),
        exitCode: 0,
        timedOut: false,
        isError: false,
      },
    ],
  }

  const parsedDirect = Boolean(directReport)
  const parsedWrapped = Boolean(wrappedReport)

  const reviewEval = evaluateTaskResultReport(EVAL_PLAN, directReport ?? undefined)
  const codeEval = evaluateTaskResultReport(CODE_EVAL_PLAN, PASSING_REPORT, {
    fileWrites: [],
    commands: [
      {
        command: 'pnpm test src/server/agent-eval-gate.test.ts',
        cwd: process.cwd(),
        exitCode: 0,
        timedOut: false,
        isError: false,
      },
    ],
  })
  const independenceEval = summarizeVerificationIndependence(PASSING_REPORT, independentEvidence)
  const blockedEval = evaluateTaskResultReport(EVAL_PLAN, BLOCKED_REPORT)
  const missingReportEval = evaluateTaskResultReport(EVAL_PLAN, undefined)

  const checks: AgentEvalGateCheck[] = [
    {
      id: 'intake-parser',
      title: 'Task result intake parser',
      target: 'Direct and wrapped tool results parse successfully',
      status: parsedDirect && parsedWrapped ? 'pass' : 'fail',
      current: `${Number(parsedDirect) + Number(parsedWrapped)}/2 parser paths resolved`,
      evidence: [
        'direct TaskResultReport input',
        'MCP text wrapper input',
        PASSING_REPORT.summary,
      ],
    },
    {
      id: 'review-evaluation',
      title: 'Review task evaluation',
      target: 'Complete reports with all acceptance criteria pass',
      status: reviewEval.ok ? 'pass' : 'fail',
      current: reviewEval.ok ? 'complete review report accepted' : reviewEval.error ?? 'failed',
      evidence: [
        EVAL_PLAN.acceptanceCriteria?.join(', ') ?? 'no criteria',
        PASSING_REPORT.summary,
      ],
    },
    {
      id: 'code-verification',
      title: 'Code task verification gate',
      target: 'Runnable code tasks require successful verification commands',
      status: codeEval.ok ? 'pass' : 'fail',
      current: codeEval.ok ? 'verification command accepted' : codeEval.error ?? 'failed',
      evidence: [
        CODE_EVAL_PLAN.requiredCommands?.[0]?.command ?? 'pnpm test',
        'exitCode=0 verification command evidence',
      ],
    },
    {
      id: 'negative-blocked',
      title: 'Blocked report rejection',
      target: 'Blocked reports stay blocked',
      status: !blockedEval.ok && !missingReportEval.ok ? 'pass' : 'fail',
      current: 'blocked and missing-report cases are rejected',
      evidence: [
        blockedEval.error ?? 'blocked report rejected',
        missingReportEval.error ?? 'missing report rejected',
      ],
    },
    {
      id: 'independent-verifier',
      title: 'Independent verifier evidence',
      target: 'Verification must mix report data with distinct runtime evidence sources',
      status: independenceEval.degraded ? 'warn' : 'pass',
      current: independenceEval.degraded
        ? `correlation ${independenceEval.correlationScore.toFixed(2)} requires downgrade`
        : `correlation ${independenceEval.correlationScore.toFixed(2)} from ${independenceEval.independentSources} independent source(s)`,
      evidence: [
        'report_task_result summary',
        'file write evidence',
        'command evidence',
      ],
    },
  ]

  const passedCases = checks.filter((check) => check.status === 'pass').length
  const failedCases = checks.filter((check) => check.status === 'fail').length

  return {
    totalCases: checks.length,
    passedCases,
    failedCases,
    checks,
    evidence: [
      'src/server/task-result-report.ts',
      'src/server/task-result-report.test.ts',
      'src/server/agent-eval-gate.ts',
    ],
  }
}

export function summarizeVerificationIndependence(
  report: TaskResultReport | undefined,
  evidence: RunToolEvidence,
): VerificationIndependenceSummary {
  const reportCommands = new Set((report?.commandsRun ?? []).map((command) => normalizeCommand(command.command)))
  const reportFiles = new Set((report?.filesChanged ?? []).map((file) => normalizePath(file.path)))
  const recordedCommands = evidence.commands.filter((command) => !command.prepare && !command.isError && !command.timedOut && command.exitCode === 0)
  const recordedFiles = evidence.fileWrites

  const independentCommandHits = recordedCommands.filter((command) => !reportCommands.has(normalizeCommand(command.command)))
  const independentFileHits = recordedFiles.filter((file) => !reportFiles.has(normalizePath(file.path)))
  const correlatedSignals =
    (recordedCommands.length - independentCommandHits.length) +
    (recordedFiles.length - independentFileHits.length)
  const totalSignals = Number(Boolean(report)) + recordedCommands.length + recordedFiles.length
  const correlationScore = totalSignals > 0 ? correlatedSignals / totalSignals : 1
  const independentSources = Number(independentCommandHits.length > 0) + Number(independentFileHits.length > 0)
  const degraded = !report || independentSources === 0 || correlationScore >= 0.5

  return {
    totalSources: totalSignals,
    independentSources,
    correlatedSignals,
    correlationScore,
    degraded,
    checks: [
      {
        id: 'report-present',
        title: 'Report present',
        target: 'Verifier starts from a concrete task report',
        status: report ? 'pass' : 'fail',
        current: report ? 'task report available' : 'missing report',
        evidence: report ? [report.summary] : ['no report evidence'],
      },
      {
        id: 'runtime-evidence',
        title: 'Runtime evidence diversity',
        target: 'At least one runtime source must be distinct from the report',
        status: independentSources > 0 ? 'pass' : 'fail',
        current: `${independentSources} independent runtime source(s)`,
        evidence: [
          ...independentCommandHits.map((command) => command.command),
          ...independentFileHits.map((file) => file.path),
        ],
      },
      {
        id: 'correlation-risk',
        title: 'Correlation risk',
        target: 'High overlap between report and runtime evidence should downgrade the verifier',
        status: correlationScore < 0.5 ? 'pass' : 'warn',
        current: `${Math.round(correlationScore * 100)}% overlap`,
        evidence: [
          `correlatedSignals=${correlatedSignals}`,
          `totalSignals=${totalSignals}`,
        ],
      },
    ],
  }
}

function normalizePath(value: string): string {
  return value.trim().replace(/\\/g, '/').replace(/^\.\/+/, '').replace(/\/+$/, '').toLowerCase()
}

function normalizeCommand(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}
