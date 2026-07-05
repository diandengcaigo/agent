'use client'

import {
  Clock,
  Cpu,
  Loader2,
  User,
} from 'lucide-react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

import { GitDiffReviewPanel } from './git-diff-review-panel'
import { HumanControlBar, type ControlAction } from './human-control-bar'
import { RunConsole, type RunMetadata, type ToolCall } from './run-console'

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export interface RunReviewProps {
  /** runId for API-driven children (GitDiffReviewPanel, HumanControlBar, RunConsole) */
  runId: string
  projectId?: string
  /** Legacy pass-through data — if provided, RunConsole skips fetching */
  run?: RunMetadata
  toolCalls?: ToolCall[]
  outputLog?: string
  className?: string
  /** If true, control bar is hidden. */
  readonly?: boolean
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function RunReview({
  runId,
  projectId,
  run,
  toolCalls = [],
  outputLog,
  className,
  readonly = false,
}: RunReviewProps) {
  const [paused, setPaused] = useState(false)

  async function handleControlAction(action: ControlAction) {
    console.log(
      `[RunReview] Control action: ${action}`,
      { runId, projectId, taskId: run?.conversationId },
    )

    // Simulate pause/resume locally (in a real app this would update server state)
    if (action === 'pause') setPaused(true)
    if (action === 'resume') setPaused(false)

    try {
      const res = await fetch(`/api/runs/${encodeURIComponent(runId)}/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, projectId, conversationId: run?.conversationId }),
      })
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(body.error ?? `HTTP ${res.status}`)
      }
      console.log(`[RunReview] ${action} succeeded`)
    } catch (err) {
      console.warn(`[RunReview] ${action} API call failed (stub mode):`, err)
    }
  }

  return (
    <div className={cn('space-y-4', className)}>
      {/* Human Control Bar */}
      {!readonly && (
        <HumanControlBar
          runId={runId}
          taskId={run?.conversationId}
          projectId={projectId}
          paused={paused}
          onAction={handleControlAction}
        />
      )}

      {/* Run metadata strip */}
      {run && (
        <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-medium">
            <Cpu className="size-4 text-muted-foreground" />
            Run Review
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <User className="size-3" />
              Agent <span className="font-medium text-foreground">{run.agent}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="size-3" />
              {run.durationMs ? formatDuration(run.durationMs) : 'In progress'}
            </span>
            {run.model && (
              <Badge variant="outline" className="text-[10px]">{run.model}</Badge>
            )}
            {run.inputTokens !== undefined && (
              <span className="tabular-nums">↗ {run.inputTokens} tokens</span>
            )}
            {run.outputTokens !== undefined && (
              <span className="tabular-nums">↘ {run.outputTokens} tokens</span>
            )}
            {run.totalTokens !== undefined && (
              <span className="tabular-nums">∑ {run.totalTokens} tokens</span>
            )}
          </div>
        </CardContent>
      </Card>
      )}

      {/* Diff Review Panel */}
      <GitDiffReviewPanel
        runId={runId}
        taskId={run?.conversationId}
        projectId={projectId}
      />

      {/* Run console (tool calls + output) */}
      <RunConsole
        runId={runId}
        projectId={projectId}
        run={run}
        toolCalls={toolCalls}
        outputLog={outputLog}
      />
    </div>
  )
}

function formatDuration(ms: number): string {
  if (ms < 1_000) return `${ms}ms`
  if (ms < 60_000) return `${(ms / 1_000).toFixed(1)}s`
  const mins = Math.floor(ms / 60_000)
  const secs = Math.floor((ms % 60_000) / 1_000)
  return `${mins}m ${secs}s`
}
