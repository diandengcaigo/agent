import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { getUsageSummary, type UsageSummary } from './usage-summary'

export interface AuditTraceCostCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface AuditTraceCostSummary {
  totalSignals: number
  passedSignals: number
  failedSignals: number
  estimatedTraceCostMicros: number
  estimatedTraceCostDollars: number
  checks: AuditTraceCostCheck[]
  evidence: string[]
}

const COST_RATES_MICROS = {
  inputToken: 1,
  outputToken: 2,
  cacheReadToken: 0,
  cacheCreationToken: 1,
}

export function summarizeAuditTraceCostGate(
  usageSummary: UsageSummary,
  auditPageText = readAuditPageText(),
  managementPageText = readManagementPageText(),
): AuditTraceCostSummary {
  const estimatedTraceCostMicros =
    usageSummary.allTime.inputTokens * COST_RATES_MICROS.inputToken +
    usageSummary.allTime.outputTokens * COST_RATES_MICROS.outputToken +
    usageSummary.allTime.cacheReadTokens * COST_RATES_MICROS.cacheReadToken +
    usageSummary.allTime.cacheCreationTokens * COST_RATES_MICROS.cacheCreationToken
  const estimatedTraceCostDollars = Math.round((estimatedTraceCostMicros / 1_000_000) * 1_000_000) / 1_000_000

  const usageVisible = usageSummary.allTime.runs > 0 && usageSummary.topConversations.length > 0
  const auditVisible = hasAuditSignals(auditPageText)
  const costTraceVisible = hasCostSignals(usageSummary)
  const controlSurfaceVisible = hasControlSurfaceSignals(managementPageText)

  const checks: AuditTraceCostCheck[] = [
    {
      id: 'usage-visibility',
      title: 'Usage visibility',
      target: 'usage summary and top conversations are visible',
      status: usageVisible ? 'pass' : 'warn',
      current: usageVisible
        ? `${usageSummary.allTime.runs} runs and ${usageSummary.topConversations.length} top conversations`
        : 'usage summary is empty',
      evidence: [
        `today=${usageSummary.today.totalTokens}`,
        `week=${usageSummary.week.totalTokens}`,
        `allTime=${usageSummary.allTime.totalTokens}`,
      ],
    },
    {
      id: 'audit-visibility',
      title: 'Audit visibility',
      target: '/audit exposes operator filters and grouped task events',
      status: auditVisible ? 'pass' : 'fail',
      current: auditVisible ? 'Operator audit view and filters present' : 'Audit view missing expected signals',
      evidence: auditVisible ? auditEvidence() : ['src/app/audit/page.tsx'],
    },
    {
      id: 'trace-cost-model',
      title: 'Trace cost model',
      target: 'trace cost can be estimated from token usage',
      status: costTraceVisible ? 'pass' : 'warn',
      current: `${estimatedTraceCostMicros} micros estimated from all-time tokens`,
      evidence: [
        `input=${usageSummary.allTime.inputTokens}`,
        `output=${usageSummary.allTime.outputTokens}`,
        `cacheRead=${usageSummary.allTime.cacheReadTokens}`,
        `cacheCreation=${usageSummary.allTime.cacheCreationTokens}`,
      ],
    },
    {
      id: 'control-surface-link',
      title: 'Control surface link',
      target: '/management/paac links audit and usage trace',
      status: controlSurfaceVisible ? 'pass' : 'warn',
      current: controlSurfaceVisible ? 'Control surface surfaces audit and usage trace' : 'Control surface link signals missing',
      evidence: controlSurfaceEvidence(),
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    estimatedTraceCostMicros,
    estimatedTraceCostDollars,
    checks,
    evidence: [
      'src/server/usage-summary.ts',
      'src/app/api/usage/summary/route.ts',
      'src/app/audit/page.tsx',
      'src/app/management/paac/page.tsx',
      'docs/paac-audit-trace-cost.md',
    ],
  }
}

export async function getAuditTraceCostGateSummary(): Promise<AuditTraceCostSummary> {
  return summarizeAuditTraceCostGate(await getUsageSummary())
}

function readAuditPageText(): string {
  return readText('src/app/audit/page.tsx')
}

function readManagementPageText(): string {
  return readText('src/app/management/paac/page.tsx')
}

function readText(relPath: string): string {
  try {
    return readFileSync(join(process.cwd(), relPath), 'utf8')
  } catch {
    return ''
  }
}

function hasAuditSignals(text: string): boolean {
  const normalized = text.toLowerCase()
  return ['operator audit view grouped by conversation, agent, and task', 'conversation', 'agent', 'event type', 'task id']
    .every((snippet) => normalized.includes(snippet.toLowerCase()))
}

function hasCostSignals(summary: UsageSummary): boolean {
  return summary.allTime.totalTokens > 0 && summary.byModel.length >= 0
}

function hasControlSurfaceSignals(text: string): boolean {
  const normalized = text.toLowerCase()
  return ['usage trace', 'open audit', 'today tokens', 'top conversations'].every((snippet) =>
    normalized.includes(snippet.toLowerCase()),
  )
}

function auditEvidence(): string[] {
  return ['src/app/audit/page.tsx', 'docs/validation/native-multi-agent-v1-release-summary.md']
}

function controlSurfaceEvidence(): string[] {
  return ['src/app/management/paac/page.tsx', 'docs/paac-control-evidence.md']
}
