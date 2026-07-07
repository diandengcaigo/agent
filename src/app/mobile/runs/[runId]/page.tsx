'use client'

import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Code,
  Cpu,
  FileCode,
  Loader2,
  Terminal,
  User,
  XCircle,
} from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export const dynamic = 'force-dynamic'

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type RunStatus = 'running' | 'success' | 'failed' | 'review' | 'pending' | 'cancelled'

interface TimelineRun {
  id: string
  agent: string
  status: RunStatus
  model?: string
  task: string
  startedAt: number
  completedAt?: number
  durationMs?: number
  inputTokens?: number
  outputTokens?: number
  totalTokens?: number
}

interface TimelineToolCall {
  id: string
  name: string
  status: 'pending' | 'running' | 'success' | 'error'
  startedAt: number
  durationMs?: number
  input?: string
  output?: string
}

/* ------------------------------------------------------------------ */
/*  Config                                                             */
/* ------------------------------------------------------------------ */

const RUN_STATUS_CONFIG: Record<RunStatus, { label: string; className: string; icon: React.ReactNode }> = {
  running: { label: '运行中', className: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30', icon: <Loader2 className="size-2.5 animate-spin" /> },
  success: { label: '成功', className: 'bg-green-500/15 text-green-600 dark:text-green-400 border-green-500/30', icon: <CheckCircle2 className="size-2.5" /> },
  failed: { label: '失败', className: 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30', icon: <XCircle className="size-2.5" /> },
  review: { label: '待审核', className: 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30', icon: <Loader2 className="size-2.5" /> },
  pending: { label: '等待中', className: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/30', icon: <Clock className="size-2.5" /> },
  cancelled: { label: '已取消', className: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/30', icon: <XCircle className="size-2.5" /> },
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function MobileRunTimelinePage() {
  const params = useParams()
  const runId = params.runId as string

  const [run, setRun] = useState<TimelineRun | null>(null)
  const [toolCalls, setToolCalls] = useState<TimelineToolCall[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expandedCall, setExpandedCall] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const [runRes, toolsRes] = await Promise.all([
          fetch(`/api/runs/${runId}`),
          fetch(`/api/tool-invocations?runId=${runId}`),
        ])

        if (!runRes.ok) throw new Error(`Failed to fetch run: ${runRes.status}`)
        const runData: TimelineRun = await runRes.json()
        if (!cancelled) setRun(runData)

        if (toolsRes.ok) {
          const toolsData: TimelineToolCall[] = await toolsRes.json()
          if (!cancelled) setToolCalls(toolsData)
        }
      } catch (err) {
        if (!cancelled) {
          // Fallback demo data
          setRun({
            id: runId,
            agent: 'Agent plutus',
            status: 'running',
            model: 'claude-sonnet-4-20250514',
            task: 'Code review and dependency update for PR #142',
            startedAt: Date.now() - 120_000,
            inputTokens: 12450,
            outputTokens: 3802,
            totalTokens: 16252,
          })
          setToolCalls([
            { id: 'tc_1', name: 'read_file', status: 'success', startedAt: Date.now() - 118_000, durationMs: 3200, input: 'path: "src/pages/dashboard.tsx"', output: 'file contents (842 lines)' },
            { id: 'tc_2', name: 'grep_search', status: 'success', startedAt: Date.now() - 112_000, durationMs: 1500, input: 'pattern: "deprecated"', output: '3 matches found' },
            { id: 'tc_3', name: 'edit_file', status: 'running', startedAt: Date.now() - 100_000, durationMs: undefined, input: 'path: "src/pages/dashboard.tsx"\nedits: [\n  { oldText: "deprecatedFunc()", newText: "newFunc()" }\n]', output: undefined },
            { id: 'tc_4', name: 'bash', status: 'pending', startedAt: Date.now() - 95_000, durationMs: undefined, input: 'command: "npm run build"', output: undefined },
          ])
          setError(err instanceof Error ? err.message : String(err))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [runId])

  if (loading && !run) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </main>
    )
  }

  if (!run) {
    return (
      <main className="min-h-screen bg-background p-4">
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-xs text-destructive">
          加载 Run 失败: {error}
        </div>
      </main>
    )
  }

  const duration = run.durationMs ?? (run.completedAt ? run.completedAt - run.startedAt : undefined)

  return (
    <main className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-10 border-b border-border/50 bg-background/95 backdrop-blur-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <Link href="/mobile" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="size-4" />
            </Link>
            <h1 className="text-sm font-semibold">
              Run <span className="font-mono">{runId.slice(0, 8)}</span>
            </h1>
          </div>
          <StatusBadge status={run.status} />
        </div>
      </div>

      <div className="space-y-3 px-4 py-3">
        {/* Run metadata */}
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardContent className="p-3">
            <div className="space-y-2">
              {/* Agent */}
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <User className="size-3.5" />
                <span className="text-foreground">{run.agent}</span>
              </div>
              {/* Task */}
              <div className="flex items-start gap-2 text-xs text-muted-foreground">
                <Terminal className="mt-0.5 size-3.5" />
                <span className="text-foreground">{run.task}</span>
              </div>
              {/* Model */}
              {run.model && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Cpu className="size-3.5" />
                  <span>{run.model}</span>
                </div>
              )}
              {/* Timing */}
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Clock className="size-3.5" />
                <span>{new Date(run.startedAt).toLocaleString('zh-CN')}</span>
                {duration !== undefined && (
                  <>
                    <span>·</span>
                    <span className="tabular-nums">{formatDuration(duration)}</span>
                  </>
                )}
              </div>
              {/* Token usage */}
              <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                {run.inputTokens !== undefined && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-blue-500/5 px-2 py-1">
                    <span className="text-blue-500">↗</span>
                    {run.inputTokens.toLocaleString()} tok
                  </span>
                )}
                {run.outputTokens !== undefined && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-green-500/5 px-2 py-1">
                    <span className="text-green-500">↘</span>
                    {run.outputTokens.toLocaleString()} tok
                  </span>
                )}
                {run.totalTokens !== undefined && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 font-medium text-foreground">
                    ∑ {run.totalTokens.toLocaleString()} tok
                  </span>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tool call timeline */}
        {toolCalls.length > 0 && (
          <div>
            <h2 className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Code className="size-3.5" />
              工具调用
              <Badge variant="secondary" className="ml-1 text-[10px]">{toolCalls.length}</Badge>
            </h2>
            <ol className="space-y-1.5">
              {toolCalls.map((call, idx) => {
                const isExpanded = expandedCall === call.id
                return (
                  <li key={call.id}>
                    <Card className="border-border/70 bg-card/95 shadow-sm">
                      <button
                        type="button"
                        className="flex w-full items-start gap-2.5 p-3 text-left"
                        onClick={() => setExpandedCall(isExpanded ? null : call.id)}
                      >
                        {/* Step number */}
                        <span className={cn(
                          'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[9px] font-medium',
                          isExpanded
                            ? 'border-2 border-primary/40 bg-primary/5 text-primary'
                            : 'border border-border/60 bg-background text-muted-foreground',
                        )}>
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className={cn('text-xs font-medium', isExpanded && 'text-primary')}>
                              {call.name}
                            </span>
                            <ToolStatusBadge status={call.status} />
                            {isExpanded ? <ChevronDown className="ml-auto size-3 shrink-0 text-muted-foreground" /> : <ChevronRight className="ml-auto size-3 shrink-0 text-muted-foreground" />}
                          </div>
                          <div className="mt-0.5 flex flex-wrap gap-1.5 text-[10px] text-muted-foreground">
                            <span>{formatRelativeTime(call.startedAt)}</span>
                            {call.durationMs !== undefined && (
                              <span className="inline-flex items-center gap-0.5">
                                <Clock className="size-2.5" />
                                {formatDuration(call.durationMs)}
                              </span>
                            )}
                          </div>

                          {isExpanded && (
                            <div className="mt-2.5 space-y-2">
                              {call.input && (
                                <div className="rounded-md border bg-muted/20">
                                  <div className="flex items-center gap-1 border-b border-border/40 px-2 py-1 text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
                                    <Code className="size-2.5" />
                                    输入
                                  </div>
                                  <pre className="overflow-x-auto p-2 text-[10px] leading-relaxed text-muted-foreground">{call.input}</pre>
                                </div>
                              )}
                              {call.output && (
                                <div className="rounded-md border bg-muted/20">
                                  <div className="flex items-center gap-1 border-b border-border/40 px-2 py-1 text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
                                    <FileCode className="size-2.5" />
                                    输出
                                  </div>
                                  <pre className="overflow-x-auto p-2 text-[10px] leading-relaxed text-muted-foreground">{call.output}</pre>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </button>
                    </Card>
                  </li>
                )
              })}
            </ol>
          </div>
        )}

        {/* Error message */}
        {error && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-50/50 px-3 py-2 text-[11px] text-amber-800 dark:bg-amber-950/20 dark:text-amber-300">
            {error}
          </div>
        )}
      </div>
    </main>
  )
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

function StatusBadge({ status }: { status: RunStatus }) {
  const c = RUN_STATUS_CONFIG[status]
  return (
    <Badge variant="outline" className={cn('flex items-center gap-1', c.className)}>
      {c.icon}
      {c.label}
    </Badge>
  )
}

function ToolStatusBadge({ status }: { status: TimelineToolCall['status'] }) {
  const config: Record<TimelineToolCall['status'], { label: string; dot: string }> = {
    pending: { label: '等待中', dot: 'bg-zinc-400' },
    running: { label: '运行中', dot: 'bg-blue-500' },
    success: { label: '成功', dot: 'bg-green-500' },
    error: { label: '失败', dot: 'bg-red-500' },
  }
  const { label, dot } = config[status]
  return (
    <span className="inline-flex items-center gap-1 text-[9px] text-muted-foreground">
      <span className={cn('size-1.5 rounded-full', dot)} />
      {label}
    </span>
  )
}

function formatDuration(ms: number): string {
  if (ms < 1_000) return `${ms}ms`
  if (ms < 60_000) return `${(ms / 1_000).toFixed(1)}s`
  const mins = Math.floor(ms / 60_000)
  const secs = Math.floor((ms % 60_000) / 1_000)
  return `${mins}m ${secs}s`
}

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return '刚刚'
  if (mins < 60) return `${mins}分钟前`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}小时前`
  return `${Math.floor(hrs / 24)}天前`
}
