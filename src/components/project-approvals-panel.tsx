'use client'

import { Check, CheckCircle2, Clock, Loader2, MessageSquare, Plus, User, XCircle } from 'lucide-react'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { ProjectApprovalRow, ProjectTaskRow } from '@/db/schema'
import { cn } from '@/lib/utils'

/* ------------------------------------------------------------------ */
/*  Risk-level config                                                  */
/* ------------------------------------------------------------------ */

const RISK_CONFIG = {
  low: { label: '低风险', color: 'border-emerald-300/30 bg-emerald-50/40 text-emerald-700 dark:border-emerald-800/30 dark:bg-emerald-950/10 dark:text-emerald-300', dot: 'bg-emerald-500' },
  medium: { label: '中风险', color: 'border-amber-300/30 bg-amber-50/40 text-amber-700 dark:border-amber-800/30 dark:bg-amber-950/10 dark:text-amber-300', dot: 'bg-amber-500' },
  high: { label: '高风险', color: 'border-rose-300/30 bg-rose-50/40 text-rose-700 dark:border-rose-800/30 dark:bg-rose-950/10 dark:text-rose-300', dot: 'bg-rose-500' },
} as const

const STATUS_CONFIG: Record<string, { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive'; icon: React.ComponentType<{ className?: string }>; className: string }> = {
  REQUESTED: { label: '待审批', variant: 'default', icon: Clock, className: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30' },
  APPROVED: { label: '已批准', variant: 'secondary', icon: CheckCircle2, className: 'bg-green-500/15 text-green-600 dark:text-green-400 border-green-500/30' },
  REJECTED: { label: '已拒绝', variant: 'destructive', icon: XCircle, className: '' },
  CANCELLED: { label: '已取消', variant: 'outline', icon: XCircle, className: '' },
  EXECUTED: { label: '已执行', variant: 'secondary', icon: CheckCircle2, className: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30' },
  EXPIRED: { label: '已过期', variant: 'outline', icon: Clock, className: 'border-zinc-400/30 text-zinc-500' },
}

/* ------------------------------------------------------------------ */
/*  Main component                                                     */
/* ------------------------------------------------------------------ */

export function ProjectApprovalsPanel({
  projectId,
  tasks,
  approvals,
}: {
  projectId: string
  tasks: ProjectTaskRow[]
  approvals: ProjectApprovalRow[]
}) {
  const router = useRouter()
  const [taskId, setTaskId] = useState('')
  const [riskLevel, setRiskLevel] = useState<'low' | 'medium' | 'high'>('medium')
  const [request, setRequest] = useState('{\n  "action": "review"\n}')
  const [resolvedBy, setResolvedBy] = useState('local-user')
  const [decisionReason, setDecisionReason] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const pendingApprovals = approvals.filter((a) => a.status === 'REQUESTED')
  const historyApprovals = approvals.filter((a) => a.status !== 'REQUESTED')

  async function createApproval(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy('create')
    setError(null)
    try {
      const parsedRequest = JSON.parse(request)
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/approvals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId: taskId.trim() || null,
          riskLevel,
          request: parsedRequest,
        }),
      })
      const body = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) throw new Error(body.error ?? response.statusText)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  async function resolveApproval(approval: ProjectApprovalRow, status: 'APPROVED' | 'REJECTED' | 'CANCELLED') {
    setBusy(`${status}-${approval.id}`)
    setError(null)
    try {
      const response = await fetch(`/api/project-approvals/${encodeURIComponent(approval.id)}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expectedVersion: approval.version,
          status,
          resolvedBy: resolvedBy.trim(),
          decisionReason: decisionReason.trim() || null,
        }),
      })
      const body = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) throw new Error(body.error ?? response.statusText)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      {/* --- Create form --- */}
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="size-4 text-primary" />
            创建审批请求
          </CardTitle>
          <CardDescription>提交一个需要人工审核的高风险操作，审批通过后自动执行。</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={(event) => void createApproval(event)}>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="grid gap-1 text-sm font-medium">
                <span>关联任务</span>
                <select
                  value={taskId}
                  onChange={(event) => setTaskId(event.currentTarget.value)}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
                >
                  <option value="">不关联任务</option>
                  {tasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.title} · {task.status}
                    </option>
                  ))}
                </select>
                <span className="text-xs font-normal text-muted-foreground">可选，审批通过后自动推进该任务。</span>
              </div>
              <div className="grid gap-1 text-sm font-medium">
                <span>风险等级</span>
                <select
                  value={riskLevel}
                  onChange={(event) => setRiskLevel(event.currentTarget.value as 'low' | 'medium' | 'high')}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
                >
                  <option value="low">低风险</option>
                  <option value="medium">中风险</option>
                  <option value="high">高风险</option>
                </select>
                <span className="text-xs font-normal text-muted-foreground">
                  {riskLevel === 'low' && '影响范围小，快速审核即可。'}
                  {riskLevel === 'medium' && '需要仔细检查后再决定。'}
                  {riskLevel === 'high' && '可能产生较大影响，请谨慎评估。'}
                </span>
              </div>
            </div>

            <div className="grid gap-1 text-sm font-medium">
              <span>请求内容 (JSON)</span>
              <Textarea value={request} onChange={(event) => setRequest(event.currentTarget.value)} className="min-h-32 font-mono text-xs" />
              <span className="text-xs font-normal text-muted-foreground">描述需要审批的具体操作内容。</span>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="grid gap-1 text-sm font-medium">
                <span>审批人</span>
                <Input value={resolvedBy} onChange={(event) => setResolvedBy(event.currentTarget.value)} />
              </div>
              <div className="grid gap-1 text-sm font-medium">
                <span>审批备注</span>
                <Input
                  value={decisionReason}
                  onChange={(event) => setDecisionReason(event.currentTarget.value)}
                  placeholder="审批意见..."
                />
              </div>
            </div>

            <Button type="submit" disabled={busy === 'create'} className="min-w-32">
              {busy === 'create' ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              提交审批
            </Button>

            {error ? (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</div>
            ) : null}
          </form>
        </CardContent>
      </Card>

      {/* --- Approval queue --- */}
      <div className="space-y-4">
        {/* Pending approvals */}
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <Clock className="size-4 text-amber-500" />
                待审批
                {pendingApprovals.length > 0 && (
                  <Badge variant="default" className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 ml-1">
                    {pendingApprovals.length}
                  </Badge>
                )}
              </CardTitle>
            </div>
            <CardDescription>以下审批请求等待你的决定。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingApprovals.length === 0 ? (
              <div className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                暂无待审批的请求。
              </div>
            ) : (
              pendingApprovals.map((approval) => (
                <ApprovalCard
                  key={approval.id}
                  approval={approval}
                  projectId={projectId}
                  busy={busy}
                  onResolve={(status) => void resolveApproval(approval, status)}
                  variant="pending"
                />
              ))
            )}
          </CardContent>
        </Card>

        {/* History */}
        {historyApprovals.length > 0 && (
          <Card className="border-border/70 bg-card/95 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <CheckCircle2 className="size-4 text-muted-foreground" />
                审批历史
                <span className="text-xs text-muted-foreground">({historyApprovals.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {historyApprovals.map((approval) => (
                <ApprovalCard
                  key={approval.id}
                  approval={approval}
                  projectId={projectId}
                  busy={busy}
                  onResolve={(status) => void resolveApproval(approval, status)}
                  variant="history"
                />
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Approval card sub-component                                        */
/* ------------------------------------------------------------------ */

function ApprovalCard({
  approval,
  projectId,
  busy,
  onResolve,
  variant,
}: {
  approval: ProjectApprovalRow
  projectId: string
  busy: string | null
  onResolve: (status: 'APPROVED' | 'REJECTED' | 'CANCELLED') => void
  variant: 'pending' | 'history'
}) {
  const statusConfig = STATUS_CONFIG[approval.status]
  const riskConfig = RISK_CONFIG[approval.riskLevel as keyof typeof RISK_CONFIG] ?? RISK_CONFIG.medium
  const isPending = variant === 'pending'

  return (
    <div
      className={cn(
        'rounded-xl border transition-shadow',
        isPending ? 'bg-background shadow-sm hover:shadow-md' : 'bg-muted/10',
      )}
    >
      <div className="p-3">
        {/* Header row */}
        <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/projects/${projectId}/approvals/${approval.id}`}
                className="truncate text-sm font-medium hover:underline"
              >
                {approval.id.slice(0, 12)}…
              </Link>
              <Badge variant={statusConfig.variant} className={statusConfig.className}>
                <statusConfig.icon className="mr-1 size-3" />
                {statusConfig.label}
              </Badge>
              <span className={cn('inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium', riskConfig.color)}>
                <span className={cn('size-1.5 rounded-full', riskConfig.dot)} />
                {riskConfig.label}
              </span>
            </div>

            {/* Metadata line */}
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <User className="size-3" />
                {approval.resolvedBy ?? '-'}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3" />
                {formatTime(approval.createdAt)}
              </span>
              {approval.taskId && (
                <span className="inline-flex items-center gap-1">
                  <MessageSquare className="size-3" />
                  task: {approval.taskId.slice(0, 8)}…
                </span>
              )}
            </div>

            {/* Decision reason */}
            {approval.decisionReason && (
              <p className="mt-1.5 text-xs text-muted-foreground">
                <span className="font-medium">备注:</span> {approval.decisionReason}
              </p>
            )}
          </div>

          {/* Action buttons — only for pending */}
          {isPending && (
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onResolve('APPROVED')}
                disabled={!!busy}
                className="border-green-300/50 text-green-700 hover:bg-green-50 hover:text-green-800 dark:border-green-800/30 dark:text-green-400 dark:hover:bg-green-950/20"
              >
                {busy === `APPROVED-${approval.id}` ? (
                  <Loader2 className="size-3.5 animate-spin mr-1" />
                ) : (
                  <Check className="size-3.5 mr-1" />
                )}
                批准
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onResolve('REJECTED')}
                disabled={!!busy}
                className="border-rose-300/50 text-rose-700 hover:bg-rose-50 hover:text-rose-800 dark:border-rose-800/30 dark:text-rose-400 dark:hover:bg-rose-950/20"
              >
                {busy === `REJECTED-${approval.id}` ? (
                  <Loader2 className="size-3.5 animate-spin mr-1" />
                ) : (
                  <XCircle className="size-3.5 mr-1" />
                )}
                拒绝
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onResolve('CANCELLED')}
                disabled={!!busy}
                className="text-muted-foreground"
              >
                取消
              </Button>
            </div>
          )}
        </div>

        {/* Request content — collapsible for history */}
        <details className="mt-3 group">
          <summary className="cursor-pointer text-[11px] font-medium uppercase tracking-wide text-muted-foreground hover:text-foreground">
            查看请求内容
          </summary>
          <pre className="mt-2 overflow-x-auto rounded-lg border bg-muted/20 p-3 text-[11px] leading-5 text-muted-foreground">
            {JSON.stringify(approval.request, null, 2)}
          </pre>
        </details>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Utils                                                              */
/* ------------------------------------------------------------------ */

function formatTime(value: number | null): string {
  if (!value) return 'n/a'
  return new Date(value).toLocaleString()
}
