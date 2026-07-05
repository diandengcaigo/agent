'use client'

import { CheckCircle2, Loader2, RotateCcw, ShieldAlert, TimerReset } from 'lucide-react'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { ProjectApprovalRow, ProjectCheckpointRow, ProjectEventOutboxRow, ProjectRecoveryDecisionRow, ProjectTaskRow } from '@/db/schema'
import type { ProjectRecoverySnapshot } from '@/server/project-recovery-service'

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

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader className="space-y-2">
          <CardTitle className="flex items-center gap-2">
            <TimerReset className="size-4 text-primary" />
            Recovery actions
          </CardTitle>
          <CardDescription>checkpoint、lease 释放和失败任务回排都写入持久化历史，便于恢复后追责。</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form className="space-y-3" onSubmit={(event) => {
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
          }}>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-1 text-sm font-medium">
                Checkpoint label
                <Input value={label} onChange={(event) => setLabel(event.currentTarget.value)} />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Created by
                <Input value={createdBy} onChange={(event) => setCreatedBy(event.currentTarget.value)} />
              </label>
            </div>
            <label className="grid gap-1 text-sm font-medium">
              Summary
              <Textarea value={summary} onChange={(event) => setSummary(event.currentTarget.value)} className="min-h-24" />
            </label>
            <Button type="submit" disabled={busy === 'checkpoint'}>
              {busy === 'checkpoint' ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
              Create checkpoint
            </Button>
          </form>

          <div className="grid gap-3 md:grid-cols-2">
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
              className="rounded-2xl border border-border/70 bg-background px-4 py-3 text-left text-sm shadow-sm transition hover:border-primary/50"
            >
              <div className="flex items-center gap-2 font-medium">
                {busy === 'release' ? <Loader2 className="size-4 animate-spin" /> : <ShieldAlert className="size-4 text-amber-600" />}
                Release expired leases
              </div>
              <div className="mt-1 text-xs text-muted-foreground">释放 {expiredLeaseTasks.length} 个过期 lease，恢复可重领状态。</div>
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
              className="rounded-2xl border border-border/70 bg-background px-4 py-3 text-left text-sm shadow-sm transition hover:border-primary/50"
            >
              <div className="flex items-center gap-2 font-medium">
                {busy === 'requeue' ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4 text-primary" />}
                Requeue failed tasks
              </div>
              <div className="mt-1 text-xs text-muted-foreground">把 {failedTasks.length} 个失败任务重新放回 DAG。</div>
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <label className="grid gap-1 text-sm font-medium">
              Actor id
              <Input value={actorId} onChange={(event) => setActorId(event.currentTarget.value)} />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Reason
              <Input value={reason} onChange={(event) => setReason(event.currentTarget.value)} />
            </label>
          </div>
          {error ? <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</div> : null}
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader className="space-y-2">
          <CardTitle>Recovery snapshot</CardTitle>
          <CardDescription>当前快照只读显示，便于和 checkpoint 历史对比。</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2">
            <SnapshotLine label="Expired leases" value={expiredLeaseTasks.length.toString()} tone={expiredLeaseTasks.length > 0 ? 'warn' : 'ok'} />
            <SnapshotLine label="Failed tasks" value={failedTasks.length.toString()} tone={failedTasks.length > 0 ? 'warn' : 'ok'} />
            <SnapshotLine label="Pending approvals" value={pendingApprovals.length.toString()} tone={pendingApprovals.length > 0 ? 'warn' : 'ok'} />
            <SnapshotLine label="Outbox backlog" value={outboxRows.filter((row) => row.status === 'pending' || row.status === 'failed').length.toString()} tone="warn" />
          </div>
          <pre className="overflow-x-auto rounded-2xl border border-border/70 bg-background/70 p-4 text-[11px] leading-5">
            {JSON.stringify(snapshot, null, 2)}
          </pre>
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-card/95 shadow-sm xl:col-span-2">
        <CardHeader>
          <CardTitle>Recovery history</CardTitle>
          <CardDescription>checkpoint 和恢复决策按时间倒序排列，刷新后仍可追溯。</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 xl:grid-cols-2">
          <HistoryList
            title="Checkpoints"
            emptyLabel="No checkpoints yet."
            items={checkpoints.map((checkpoint) => ({
              key: checkpoint.id,
              title: checkpoint.label,
              meta: `by ${checkpoint.createdBy} · ${formatTime(checkpoint.createdAt)}`,
              body: checkpoint.summary ?? 'n/a',
            }))}
          />
          <HistoryList
            title="Recovery decisions"
            emptyLabel="No recovery decisions yet."
            items={decisions.map((decision) => ({
              key: decision.id,
              title: `${decision.action} · ${decision.status}`,
              meta: `by ${decision.actorId} · ${formatTime(decision.createdAt)}`,
              body: decision.reason ?? JSON.stringify(decision.payload),
            }))}
          />
        </CardContent>
      </Card>
    </div>
  )
}

function SnapshotLine({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone: 'ok' | 'warn'
}) {
  return (
    <div className="rounded-2xl border bg-background px-3 py-2">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 flex items-center gap-2 text-sm font-medium">
        <Badge variant={tone === 'warn' ? 'destructive' : 'secondary'}>{value}</Badge>
      </div>
    </div>
  )
}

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
      <h3 className="text-sm font-medium">{title}</h3>
      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">{emptyLabel}</div>
      ) : (
        items.map((item) => (
          <div key={item.key} className="rounded-2xl border bg-background p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{item.title}</div>
                <div className="text-xs text-muted-foreground">{item.meta}</div>
              </div>
            </div>
            <div className="mt-2 line-clamp-3 text-xs text-muted-foreground">{item.body}</div>
          </div>
        ))
      )}
    </div>
  )
}

function formatTime(value: number): string {
  return new Date(value).toLocaleString()
}
