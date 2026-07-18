'use client'

import { CheckCircle2, FileText, Loader2, RotateCcw, ShieldAlert, XCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import type { ApiErrorEnvelope, ReviewQueueItem } from '@/shared/roadmap-domain-contracts'

export function ProjectReviewQueuePanel({
  projectId,
  reviewQueue,
}: {
  projectId: string
  reviewQueue: ReviewQueueItem[]
}) {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  const [comments, setComments] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)

  const pendingCount = useMemo(() => reviewQueue.filter((item) => item.status === 'pending').length, [reviewQueue])
  const blockerCount = useMemo(
    () => reviewQueue.filter((item) => item.pendingApprovalIds.length > 0).length,
    [reviewQueue],
  )

  async function resolveReview(reviewId: string, decision: 'approved' | 'rejected' | 'needs_evidence') {
    setBusy(`${reviewId}:${decision}`)
    setError(null)
    try {
      const response = await fetch(
        `/api/projects/${encodeURIComponent(projectId)}/review-queue/${encodeURIComponent(reviewId)}/resolve`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decision,
            reviewerId: 'operator',
            comments: comments[reviewId]?.trim() || null,
          }),
        },
      )
      const body = (await response.json().catch(() => ({}))) as Partial<ApiErrorEnvelope>
      if (!response.ok) throw new Error(body.error?.message ?? body.error?.code ?? response.statusText)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-3">
        {error ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}
        {reviewQueue.length === 0 ? (
          <Card className="border-dashed border-border/60 bg-card/80">
            <CardContent className="p-6 text-sm text-muted-foreground">
              No project reviews yet.
            </CardContent>
          </Card>
        ) : (
          reviewQueue.map((item) => {
            const canResolve = item.status === 'pending'
            return (
              <Card key={item.id} className="border-border/70 bg-card/95 shadow-sm">
                <CardHeader className="gap-2 border-b">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                      <CardTitle className="truncate text-base">{item.taskTitle}</CardTitle>
                      <CardDescription className="mt-1">
                        {item.id} · task {item.taskId} · {new Date(item.createdAt).toLocaleString()}
                      </CardDescription>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant={item.status === 'pending' ? 'default' : 'secondary'}>{item.status}</Badge>
                      <Badge variant="outline">{item.taskStatus}</Badge>
                      <Badge variant={item.risk === 'high' ? 'destructive' : item.risk === 'medium' ? 'secondary' : 'outline'}>{item.risk}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 pt-4">
                  <div className="grid gap-3 lg:grid-cols-3">
                    <EvidenceBlock title="Diff" value={item.diffSummary ?? 'No diff summary.'} />
                    <EvidenceBlock title="Changed files" value={item.changedFiles.length > 0 ? item.changedFiles.join(', ') : 'No changed files.'} />
                    <EvidenceBlock title="Risk notes" value={item.riskNotes ?? 'No risk notes.'} />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {item.evidence.length === 0 ? (
                      <Badge variant="outline">no evidence refs</Badge>
                    ) : (
                      item.evidence.map((evidence) => (
                        <Badge key={`${evidence.kind}:${evidence.id}`} variant="outline">
                          {evidence.kind}: {evidence.label ?? evidence.id}
                        </Badge>
                      ))
                    )}
                  </div>

                  {item.pendingApprovalIds.length > 0 ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                      <ShieldAlert className="mr-2 inline size-4" />
                      Pending approval blocker: {item.pendingApprovalIds.join(', ')}
                    </div>
                  ) : null}

                  <Textarea
                    value={comments[item.id] ?? ''}
                    onChange={(event) => setComments((current) => ({ ...current, [item.id]: event.currentTarget.value }))}
                    placeholder="Review comment"
                    className="min-h-20"
                    disabled={!canResolve}
                  />

                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" disabled={!canResolve || busy === `${item.id}:approved`} onClick={() => void resolveReview(item.id, 'approved')}>
                      {busy === `${item.id}:approved` ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                      Approve
                    </Button>
                    <Button type="button" size="sm" variant="outline" disabled={!canResolve || busy === `${item.id}:needs_evidence`} onClick={() => void resolveReview(item.id, 'needs_evidence')}>
                      {busy === `${item.id}:needs_evidence` ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
                      Need evidence
                    </Button>
                    <Button type="button" size="sm" variant="outline" disabled={!canResolve || busy === `${item.id}:rejected`} onClick={() => void resolveReview(item.id, 'rejected')}>
                      {busy === `${item.id}:rejected` ? <Loader2 className="size-4 animate-spin" /> : <XCircle className="size-4" />}
                      Reject
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })
        )}
      </div>

      <aside className="space-y-3">
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="size-4 text-primary" />
              Review gate
            </CardTitle>
            <CardDescription>Review decisions are written as structured project events.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            <Metric label="Pending" value={pendingCount} />
            <Metric label="Approval blockers" value={blockerCount} />
            <Metric label="Evidence refs" value={reviewQueue.reduce((sum, item) => sum + item.evidence.length, 0)} />
          </CardContent>
        </Card>
      </aside>
    </div>
  )
}

function EvidenceBlock({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-xl border bg-background px-3 py-2">
      <div className="text-[11px] font-medium uppercase text-muted-foreground">{title}</div>
      <div className="mt-1 line-clamp-3 text-sm">{value}</div>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border bg-background px-3 py-2">
      <div className="text-[11px] uppercase text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold">{value}</div>
    </div>
  )
}
