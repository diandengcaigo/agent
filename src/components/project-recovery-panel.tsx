'use client'

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  History,
  Loader2,
  RotateCcw,
  ShieldAlert,
  TimerReset,
  User,
} from 'lucide-react'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { ProjectApprovalRow, ProjectCheckpointRow, ProjectEventOutboxRow, ProjectRecoveryDecisionRow, ProjectTaskRow } from '@/db/schema'
import type { ProjectRecoverySnapshot } from '@/server/project-recovery-service'
import { cn } from '@/lib/utils'

/* ------------------------------------------------------------------ */
/*  Main component                                                     */
/* ------------------------------------------------------------------ */

export function ProjectRecoveryPanel({
  projectId,
  snapshot,
  checkpoints,
  decisions,
  expiredLeaseTasks,
  failedTasks,
  pendingApprovals,
  outboxRows,
}: {
  projectId: string
  snapshot: ProjectRecoverySnapshot
  checkpoints: ProjectCheckpointRow[]
  decisions: ProjectRecoveryDecisionRow[]
  expiredLeaseTasks: ProjectTaskRow[]
  failedTasks: ProjectTaskRow[]
  pendingApprovals: ProjectApprovalRow[]
  outboxRows: ProjectEventOutboxRow[]
}) {
  const router = useRouter()
  const [label, setLabel] = useState('manual checkpoint')
  const [summary, setSummary] = useState('')
  const [createdBy, setCreatedBy] = useState('local-user')
  const [actorId, setActorId] = useState('local-user')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [expandedSnapshot, setExpandedSnapshot] = useState(false)

  const outboxPendingOrFailed = outboxRows.filter(
    (row) => row.status === 'pending' || row.status === 'failed',
  )

  async function postAction(body: Record<string, unknown>, busyKey: string) {
    setBusy(busyKey)
    setError(null)
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/recovery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const payload = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  /* --- Compute health state --- */
  const healthItems = [
    { label: '过期 Lease', count: expiredLeaseTasks.length, warn: expiredLeaseTasks.length > 0 },
    { label: '失败任务', count: failedTasks.length, warn: failedTasks.length > 0 },
    { label: '待审批', count: pendingApprovals.length, warn: pendingApprovals.length > 0 },
    { label: 'Outbox 积压', count: outboxPendingOrFailed.length, warn: outboxPendingOrFailed.length > 0 },
  ] as const
  const hasIssues = healthItems.some((item) => item.warn)

  return (
    <div className="space-y-4">
      {/* Header description */}
      <div className={cn(
        'rounded-2xl border p-4 text-sm',
        hasIssues
          ? 'border-amber-300/30 bg-amber-50/40 dark:border-amber-800/30 dark:bg-amber-950/10'
          : 'border-emerald-300/30 bg-emerald-50/40 dark:border-emerald-800/30 dark:bg-emerald-950/10',
      )}>
        <div className="flex items-center gap-2 font-medium">
          {hasIssues ? (
            <>
              <AlertTriangle className="size-4 text-amber-600" />
              <span className="text-amber-800 dark:text-amber-200">项目需要恢复操作</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="size-4 text-emerald-600" />
              <span className="text-emerald-800 dark:text-emerald-200">一切正常</span>
            </>
          )}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {hasIssues
            ? '存在过期 Lease、失败任务或待审批项，建议尽快处理以恢复项目正常运行。'
            : '项目运行状态良好，无需恢复操作。'}
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        {/* --- Left column: Actions --- */}
        <div className="space-y-4">
          {/* Health overview */}
          <Card className="border-border/70 bg-card/95 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <TimerReset className="size-4 text-primary" />
                恢复操作
              </CardTitle>
              <CardDescription>创建检查点、释放过期 Lease、重排失败任务——所有操作都会记录到恢复历史。</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Action buttons grid */}
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() =>
                    void postAction(
                      {
                        action: 'release-expired-leases',
                        actorId: actorId.trim(),
                        reason: reason.trim() || null,
                      },
                      'release',
                    )
                  }
                  disabled={busy === 'release' || expiredLeaseTasks.length === 0}
                  className={cn(
                    'rounded-2xl border bg-background px-4 py-3.5 text-left text-sm shadow-sm transition',
                    expiredLeaseTasks.length > 0
                      ? 'border-amber-300/50 hover:border-amber-500/70 hover:shadow-md'
                      : 'border-border/40 opacity-50',
                  )}
                >
                  <div className="flex items-center gap-2 font-medium">
                    {busy === 'release' ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <ShieldAlert className={cn('size-4', expiredLeaseTasks.length > 0 ? 'text-amber-600' : 'text-muted-foreground')} />
                    )}
                    释放过期 Lease
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 text-xs">
                    <Badge variant={expiredLeaseTasks.length > 0 ? 'destructive' : 'secondary'}>
                      {expiredLeaseTasks.length} 个
                    </Badge>
                    <span className="text-muted-foreground">释放后任务可重新领取执行</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void postAction(
                      {
                        action: 'requeue-failed-tasks',
                        actorId: actorId.trim(),
                        reason: reason.trim() || null,
                      },
                      'requeue',
                    )
                  }
                  disabled={busy === 'requeue' || failedTasks.length === 0}
                  className={cn(
                    'rounded-2xl border bg-background px-4 py-3.5 text-left text-sm shadow-sm transition',
                    failedTasks.length > 0
                      ? 'border-rose-300/50 hover:border-rose-500/70 hover:shadow-md'
                      : 'border-border/40 opacity-50',
                  )}
                >
                  <div className="flex items-center gap-2 font-medium">
                    {busy === 'requeue' ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <RotateCcw className={cn('size-4', failedTasks.length > 0 ? 'text-primary' : 'text-muted-foreground')} />
                    )}
                    重排失败任务
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 text-xs">
                    <Badge variant={failedTasks.length > 0 ? 'destructive' : 'secondary'}>
                      {failedTasks.length} 个
                    </Badge>
                    <span className="text-muted-foreground">重新放回 DAG 队列</span>
                  </div>
                </button>
              </div>

              {/* Checkpoint form */}
              <div className="rounded-2xl border border-border/70 bg-background p-4">
                <h3 className="flex items-center gap-2 text-sm font-medium mb-3">
                  <CheckCircle2 className="size-4 text-emerald-600" />
                  创建手动检查点
                </h3>
                <form
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault()
                    void postAction(
                      {
                        action: 'checkpoint',
                        label: label.trim(),
                        summary: summary.trim() || null,
                        createdBy: createdBy.trim(),
                      },
                      'checkpoint',
                    )
                  }}
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="grid gap-1 text-sm font-medium">
                      <span>检查点标签</span>
                      <Input
                        value={label}
                        onChange={(event) => setLabel(event.currentTarget.value)}
                        placeholder="例如：v1.0 发布前快照"
                      />
                      <span className="text-xs font-normal text-muted-foreground">
                        给检查点起个名字，方便后续回溯。
                      </span>
                    </div>
                    <div className="grid gap-1 text-sm font-medium">
                      <span>创建人</span>
                      <Input
                        value={createdBy}
                        onChange={(event) => setCreatedBy(event.currentTarget.value)}
                      />
                    </div>
                  </div>
                  <div className="grid gap-1 text-sm font-medium">
                    <span>检查点说明</span>
                    <Textarea
                      value={summary}
                      onChange={(event) => setSummary(event.currentTarget.value)}
                      className="min-h-20"
                      placeholder="描述当前项目状态、已完成的工作和注意事项..."
                    />
                  </div>
                  <Button type="submit" disabled={busy === 'checkpoint'} className="min-w-32">
                    {busy === 'checkpoint' ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                    创建检查点
                  </Button>
                </form>
              </div>

              {/* Actor / Reason inputs */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1 text-sm font-medium">
                  <span className="flex items-center gap-1">
                    <User className="size-3.5 text-muted-foreground" />
                    操作人
                  </span>
                  <Input value={actorId} onChange={(event) => setActorId(event.currentTarget.value)} />
                </div>
                <div className="grid gap-1 text-sm font-medium">
                  <span className="flex items-center gap-1">
                    <FileText className="size-3.5 text-muted-foreground" />
                    操作原因
                  </span>
                  <Input
                    value={reason}
                    onChange={(event) => setReason(event.currentTarget.value)}
                    placeholder="说明执行恢复操作的原因..."
                  />
                </div>
              </div>

              {error ? (
                <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                  {error}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        {/* --- Right column: Snapshot --- */}
        <div className="space-y-4">
          {/* Health summary cards */}
          <Card className="border-border/70 bg-card/95 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <TimerReset className="size-4 text-primary" />
                当前状态
              </CardTitle>
              <CardDescription>项目运行健康概览。</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-2">
                {healthItems.map((item) => (
                  <div key={item.label} className={cn(
                    'rounded-xl border px-3 py-2.5 transition',
                    item.warn
                      ? 'border-amber-200/60 bg-amber-50/30 dark:border-amber-900/30 dark:bg-amber-950/10'
                      : 'border-border/40 bg-background',
                  )}>
                    <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
                      {item.label}
                    </div>
                    <div className="mt-0.5 text-lg font-semibold tabular-nums">
                      {item.count}
                    </div>
                  </div>
                ))}
              </div>

              {/* Snapshot data — collapsible */}
              <button
                type="button"
                onClick={() => setExpandedSnapshot(!expandedSnapshot)}
                className="mt-3 flex w-full items-center justify-between rounded-lg border bg-muted/10 px-3 py-2 text-xs transition hover:bg-muted/20"
              >
                <span className="font-medium text-muted-foreground">
                  {expandedSnapshot ? '收起' : '展开'}快照详情
                </span>
                <span className="text-muted-foreground">{expandedSnapshot ? '▲' : '▼'}</span>
              </button>
              {expandedSnapshot && (
                <pre className="mt-2 overflow-x-auto rounded-2xl border border-border/70 bg-background/70 p-4 text-[11px] leading-5">
                  {JSON.stringify(snapshot, null, 2)}
                </pre>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* --- Full-width: Recovery history --- */}
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="size-4 text-primary" />
            恢复历史
          </CardTitle>
          <CardDescription>检查点和恢复决策按时间倒序排列，刷新后仍可追溯。</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 xl:grid-cols-2">
          <HistoryList
            title="检查点"
            emptyLabel="暂无检查点。"
            items={checkpoints.map((checkpoint) => ({
              key: checkpoint.id,
              title: checkpoint.label,
              meta: `由 ${checkpoint.createdBy} 创建 · ${formatTime(checkpoint.createdAt)}`,
              body: checkpoint.summary ?? '无说明',
            }))}
          />
          <HistoryList
            title="恢复决策"
            emptyLabel="暂无恢复决策。"
            items={decisions.map((decision) => ({
              key: decision.id,
              title: `${decision.action} · ${decision.status}`,
              meta: `由 ${decision.actorId} 执行 · ${formatTime(decision.createdAt)}`,
              body: decision.reason ?? JSON.stringify(decision.payload),
            }))}
          />
        </CardContent>
      </Card>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

function HistoryList({
  title,
  emptyLabel,
  items,
}: {
  title: string
  emptyLabel: string
  items: Array<{ key: string; title: string; meta: string; body: string }>
}) {
  return (
    <div className="space-y-3">
      <h3 className="flex items-center gap-2 text-sm font-medium">
        <Clock className="size-3.5 text-muted-foreground" />
        {title}
        {items.length > 0 && (
          <Badge variant="secondary" className="text-xs">{items.length}</Badge>
        )}
      </h3>
      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          {emptyLabel}
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.key} className="rounded-2xl border bg-background p-3 transition hover:border-primary/30">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{item.title}</div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <User className="size-3" />
                    {item.meta}
                  </div>
                </div>
              </div>
              {item.body && (
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                  {item.body}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function formatTime(value: number): string {
  return new Date(value).toLocaleString('zh-CN')
}
