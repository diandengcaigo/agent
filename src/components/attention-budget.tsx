'use client'

import { AlertTriangle, ArrowRightLeft, MessagesSquare, ShieldAlert } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { usePendingBashCommands, usePendingHandoffs, usePendingMcpToolApprovals, usePendingQuestions, usePendingWrites } from '@/stores/app-store'

type AttentionLevel = 'calm' | 'watch' | 'elevated' | 'critical'

export interface AttentionBudgetCounts {
  questions: number
  writes: number
  handoffs: number
  bashCommands: number
  mcpApprovals: number
}

export interface AttentionBudgetSnapshot {
  counts: AttentionBudgetCounts
  score: number
  level: AttentionLevel
  title: string
  description: string
  escalationPath: string[]
}

export function summarizeAttentionBudget(counts: AttentionBudgetCounts): AttentionBudgetSnapshot {
  const score =
    counts.questions * 2 +
    counts.writes +
    counts.handoffs * 2 +
    counts.bashCommands +
    counts.mcpApprovals

  let level: AttentionLevel = 'calm'
  if (score >= 7) level = 'critical'
  else if (score >= 4) level = 'elevated'
  else if (score >= 1) level = 'watch'

  const escalationPath =
    level === 'critical'
      ? ['当前 Agent', '用户', '项目负责人']
      : level === 'elevated'
        ? ['当前 Agent', '用户']
        : level === 'watch'
          ? ['当前 Agent']
          : []

  return {
    counts,
    score,
    level,
    title:
      level === 'critical'
        ? '注意力预算告急'
        : level === 'elevated'
          ? '注意力预算偏高'
          : level === 'watch'
            ? '有待处理项'
            : '当前无需升级',
    description:
      level === 'critical'
        ? '多个等待项叠加，建议尽快合并处理或升级给用户/项目负责人。'
        : level === 'elevated'
          ? '当前会话已有多个等待项，建议先集中处理一个焦点。'
          : level === 'watch'
            ? '当前只有少量等待项，按队列顺序处理即可。'
            : '没有需要立即分配人工注意力的待处理项。',
    escalationPath,
  }
}

export function AttentionBudgetSummary({ conversationId, compact = false }: { conversationId: string; compact?: boolean }) {
  const counts = useAttentionBudgetCounts(conversationId)
  const snapshot = summarizeAttentionBudget(counts)

  if (snapshot.score === 0) return null

  return (
    <div
      className={cn(
        'flex items-center gap-2 rounded-[20px] border px-3 py-2 text-xs shadow-sm backdrop-blur-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md',
        snapshot.level === 'critical'
          ? 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/20 dark:text-rose-100'
          : snapshot.level === 'elevated'
            ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-100'
            : 'border-sky-200 bg-sky-50 text-sky-950 dark:border-sky-900/60 dark:bg-sky-950/20 dark:text-sky-100',
        compact && 'rounded-[16px]',
      )}
    >
      {snapshot.level === 'critical' ? (
        <ShieldAlert className="size-4 shrink-0" />
      ) : snapshot.level === 'elevated' ? (
        <AlertTriangle className="size-4 shrink-0" />
      ) : (
        <MessagesSquare className="size-4 shrink-0" />
      )}

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium">{snapshot.title}</span>
          <Badge variant="secondary" className="h-5 rounded-full border border-border/60 bg-background/85 px-1.5 text-[10px] shadow-sm">
            {snapshot.score} 分
          </Badge>
          <span className="text-[11px] opacity-80">
            Q{counts.questions} · W{counts.writes} · H{counts.handoffs} · B{counts.bashCommands} · M{counts.mcpApprovals}
          </span>
        </div>
        <div className="mt-0.5 text-[11px] opacity-90">
          {snapshot.description}
          {snapshot.escalationPath.length > 0 && (
            <span className="ml-1 inline-flex items-center gap-1">
              <ArrowRightLeft className="size-3.5" />
              {snapshot.escalationPath.join(' → ')}
            </span>
          )}
        </div>
      </div>

      {!compact && snapshot.level !== 'calm' && (
        <div className="shrink-0 text-[10px] font-medium uppercase tracking-wide opacity-80">
          {snapshot.level}
        </div>
      )}
    </div>
  )
}

function useAttentionBudgetCounts(conversationId: string): AttentionBudgetCounts {
  const questions = usePendingQuestions(conversationId)
  const writes = usePendingWrites(conversationId)
  const handoffs = usePendingHandoffs(conversationId)
  const bashCommands = usePendingBashCommands(conversationId)
  const mcpApprovals = usePendingMcpToolApprovals(conversationId)

  return {
    questions: questions.length,
    writes: writes.length,
    handoffs: handoffs.length,
    bashCommands: bashCommands.length,
    mcpApprovals: mcpApprovals.length,
  }
}
