'use client'

import {
  CheckCircle2,
  Clock,
  Loader2,
  Terminal,
  XCircle,
} from 'lucide-react'
import { useEffect, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type RunStatus = 'running' | 'success' | 'failed' | 'review' | 'pending' | 'cancelled'

export interface ToolCall {
  id: string
  name: string
  status: 'pending' | 'running' | 'success' | 'error'
  startedAt: number
  durationMs?: number
  input?: string
  output?: string
}

export interface RunMetadata {
  id: string
  agent: string
  status: RunStatus
  startedAt: number
  completedAt?: number
  durationMs?: number
  inputTokens?: number
  outputTokens?: number
  totalTokens?: number
  model?: string
  projectId?: string
  conversationId?: string
}

export interface RunConsoleProps {
  /** Accept runId + projectId for real API wiring */
  runId: string
  projectId?: string
  /** Legacy prop — kept for backward compat; if provided takes precedence */
  run?: RunMetadata
  toolCalls?: ToolCall[]
  outputLog?: string
  className?: string
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function RunConsole({
  runId,
  projectId,
  run: runProp,
  toolCalls: toolCallsProp,
  outputLog: outputLogProp,
  className,
}: RunConsoleProps) {
  const [expandedCall, setExpandedCall] = useState<string | null>(null)

  /* --- API-driven data (when runId is given and no run prop) --- */
  const [fetchedRun, setFetchedRun] = useState<RunMetadata | null>(null)
  const [fetchedToolCalls, setFetchedToolCalls] = useState<ToolCall[]>([])
  const [fetchedOutputLog, setFetchedOutputLog] = useState<string | undefined>(undefined)
  const [fetchError, setFetchError] = useState<string | null>(null)

  useEffect(() => {
    if (runProp) return // legacy mode — skip fetching

    let cancelled = false

    async function load() {
      try {
        const [runRes, invocationsRes] = await Promise.all([
          fetch(`/api/runs/${runId}`),
          fetch(`/api/tool-invocations?runId=${runId}`),
        ])

        if (!runRes.ok) throw new Error(`Failed to fetch run: ${runRes.status}`)
        const runData: RunMetadata = await runRes.json()

        let toolData: ToolCall[] = []
        if (invocationsRes.ok) {
          toolData = (await invocationsRes.json()) as ToolCall[]
        }

        if (!cancelled) {
          setFetchedRun(runData)
          setFetchedToolCalls(toolData)
          // Some backends return outputLog directly on the run response
          if ('outputLog' in runData) {
            setFetchedOutputLog((runData as unknown as { outputLog: string }).outputLog)
          }
          setFetchError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setFetchError(err instanceof Error ? err.message : String(err))
        }
      }
    }

    void load()
    return () => { cancelled = true }
  }, [runId, runProp])

  /* Resolve effective data — legacy props win */
  const run = runProp ?? fetchedRun
  const toolCalls = toolCallsProp ?? fetchedToolCalls
  const outputLog = outputLogProp ?? fetchedOutputLog

  /* --- Render --- */
  if (!run && !fetchError && !runProp) {
    return (
      <div className={cn('flex items-center justify-center py-12', className)}>
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (fetchError && !run) {
    return (
      <div className={cn('rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-xs text-destructive', className)}>
        Failed to load run: {fetchError}
      </div>
    )
  }

  if (!run) return null

  const duration = run.durationMs ?? (run.completedAt ? run.completedAt - run.startedAt : undefined)

  return (
    <div className={cn('space-y-3', className)}>
      {/* Run metadata header */}
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader className="gap-2 pb-3">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <Terminal className="size-4 text-muted-foreground" />
                Run {run.id.slice(0, 8)}
                <RunStatusBadge status={run.status} />
              </CardTitle>
              <CardDescription className="mt-1 text-xs">
                Agent <span className="font-medium text-foreground">{run.agent}</span>
                {run.model && <> · model <span className="font-medium text-foreground">{run.model}</span></>}
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
              {duration !== undefined && (
                <span className="flex items-center gap-1">
                  <Clock className="size-3" />
                  {formatDuration(duration)}
                </span>
              )}
              {run.inputTokens !== undefined && (
                <span className="tabular-nums">↗ {run.inputTokens} tok</span>
              )}
              {run.outputTokens !== undefined && (
                <span className="tabular-nums">↘ {run.outputTokens} tok</span>
              )}
              {run.totalTokens !== undefined && (
                <span className="tabular-nums">∑ {run.totalTokens} tok</span>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Tool invocation timeline */}
      {toolCalls.length > 0 && (
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader className="border-b border-border/50 pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <Terminal className="size-3.5 text-muted-foreground" />
              Tool Invocations
              <span className="text-xs text-muted-foreground">({toolCalls.length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="max-h-[320px]">
              <ol className="divide-y divide-border/40">
                {toolCalls.map((call, idx) => (
                  <li key={call.id}>
                    <button
                      type="button"
                      className="flex w-full items-start gap-3 px-4 py-2.5 text-left transition-colors hover:bg-muted/20"
                      onClick={() => setExpandedCall(expandedCall === call.id ? null : call.id)}
                    >
                      <span className={cn(
                        'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-medium',
                        'border border-border/60 bg-background text-muted-foreground',
                      )}>
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{call.name}</span>
                          <ToolCallStatusBadge status={call.status} />
                        </div>
                        <div className="mt-0.5 flex gap-2 text-[11px] text-muted-foreground">
                          <span>{formatRelativeTime(call.startedAt)}</span>
                          {call.durationMs !== undefined && (
                            <span>· {formatDuration(call.durationMs)}</span>
                          )}
                        </div>
                        {expandedCall === call.id && (
                          <div className="mt-2 space-y-2">
                            {call.input && (
                              <div>
                                <div className="mb-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                                  Input
                                </div>
                                <pre className="overflow-x-auto rounded-lg border bg-muted/20 p-2 text-[11px] leading-relaxed text-muted-foreground">
                                  {call.input}
                                </pre>
                              </div>
                            )}
                            {call.output && (
                              <div>
                                <div className="mb-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                                  Output
                                </div>
                                <pre className="overflow-x-auto rounded-lg border bg-muted/20 p-2 text-[11px] leading-relaxed text-muted-foreground">
                                  {call.output}
                                </pre>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ol>
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      {/* Output log area */}
      {outputLog && (
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader className="border-b border-border/50 pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <Terminal className="size-3.5 text-muted-foreground" />
              Output Log
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="max-h-[400px]">
              <pre className="whitespace-pre-wrap break-all p-4 font-mono text-[12px] leading-relaxed text-muted-foreground">
                {outputLog}
              </pre>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

export function RunStatusBadge({ status }: { status: RunStatus }) {
  const config: Record<RunStatus, { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive'; className: string }> = {
    running: { label: 'Running', variant: 'default', className: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30' },
    success: { label: 'Success', variant: 'secondary', className: 'bg-green-500/15 text-green-600 dark:text-green-400 border-green-500/30' },
    failed: { label: 'Failed', variant: 'destructive', className: '' },
    review: { label: 'Review', variant: 'outline', className: 'border-purple-500/30 text-purple-600 dark:text-purple-400' },
    pending: { label: 'Pending', variant: 'outline', className: '' },
    cancelled: { label: 'Cancelled', variant: 'outline', className: '' },
  }
  const c = config[status]
  return (
    <Badge variant={c.variant} className={c.className}>
      {status === 'running' && <Loader2 className="mr-1 size-2.5 animate-spin" />}
      {status === 'success' && <CheckCircle2 className="mr-1 size-2.5" />}
      {status === 'failed' && <XCircle className="mr-1 size-2.5" />}
      {c.label}
    </Badge>
  )
}

function ToolCallStatusBadge({ status }: { status: ToolCall['status'] }) {
  const config: Record<ToolCall['status'], { label: string; dot: string }> = {
    pending: { label: 'Pending', dot: 'bg-zinc-400' },
    running: { label: 'Running', dot: 'bg-blue-500' },
    success: { label: 'Success', dot: 'bg-green-500' },
    error: { label: 'Error', dot: 'bg-red-500' },
  }
  const { label, dot } = config[status]
  return (
    <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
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
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}
