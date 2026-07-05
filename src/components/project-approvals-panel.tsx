'use client'

import { Check, Loader2, Plus, Slash } from 'lucide-react'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { ProjectApprovalRow, ProjectTaskRow } from '@/db/schema'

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
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="size-4 text-primary" />
            Create approval
          </CardTitle>
          <CardDescription>把高风险动作、参数 diff 和责任人从技术回调收口成可见审批记录。</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-3" onSubmit={(event) => void createApproval(event)}>
            <label className="grid gap-1 text-sm font-medium">
              Task
              <select
                value={taskId}
                onChange={(event) => setTaskId(event.currentTarget.value)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
              >
                <option value="">No task binding</option>
                {tasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title} · {task.status}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Risk level
              <select
                value={riskLevel}
                onChange={(event) => setRiskLevel(event.currentTarget.value as 'low' | 'medium' | 'high')}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
              >
                <option value="low">low</option>
                <option value="medium">medium</option>
                <option value="high">high</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Request JSON
              <Textarea value={request} onChange={(event) => setRequest(event.currentTarget.value)} className="min-h-40 font-mono text-xs" />
            </label>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-1 text-sm font-medium">
                Resolved by
                <Input value={resolvedBy} onChange={(event) => setResolvedBy(event.currentTarget.value)} />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Decision reason
                <Input value={decisionReason} onChange={(event) => setDecisionReason(event.currentTarget.value)} />
              </label>
            </div>
            <Button type="submit" disabled={busy === 'create'}>
              {busy === 'create' ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              Create approval
            </Button>
            {error ? <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</div> : null}
          </form>
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Slash className="size-4 text-primary" />
            Approval queue
          </CardTitle>
          <CardDescription>pending approval 会一直保留，直到明确批准、拒绝或取消。</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {approvals.length === 0 ? (
            <div className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              No approvals yet.
            </div>
          ) : (
            approvals.map((approval) => (
              <div key={approval.id} className="rounded-xl border bg-background p-3">
                <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-medium">
                        <Link href={`/projects/${projectId}/approvals/${approval.id}`} className="hover:underline">
                          {approval.id}
                        </Link>
                      </h3>
                      <Badge variant={approval.status === 'PENDING' ? 'default' : 'secondary'}>{approval.status}</Badge>
                      <Badge variant="outline">{approval.riskLevel}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      task {approval.taskId ?? 'none'} · version v{approval.version} · created {formatTime(approval.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {approval.status === 'PENDING' ? (
                      <>
                        <Button type="button" variant="outline" size="sm" onClick={() => void resolveApproval(approval, 'APPROVED')} disabled={busy === `APPROVED-${approval.id}`}>
                          {busy === `APPROVED-${approval.id}` ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                          Approve
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => void resolveApproval(approval, 'REJECTED')} disabled={busy === `REJECTED-${approval.id}`}>
                          Reject
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => void resolveApproval(approval, 'CANCELLED')} disabled={busy === `CANCELLED-${approval.id}`}>
                          Cancel
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>

                <pre className="mt-3 overflow-x-auto rounded-lg border bg-muted/20 p-3 text-[11px] leading-5 text-muted-foreground">
                  {JSON.stringify(approval.request, null, 2)}
                </pre>

                <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                  <span>resolved by {approval.resolvedBy ?? 'n/a'}</span>
                  <span>reason {approval.decisionReason ?? 'n/a'}</span>
                  <span>resolved {formatTime(approval.resolvedAt)}</span>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function formatTime(value: number | null): string {
  if (!value) return 'n/a'
  return new Date(value).toLocaleString()
}
