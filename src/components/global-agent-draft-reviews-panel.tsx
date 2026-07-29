'use client'

import { CheckCircle2, ClipboardCheck, Loader2, ShieldAlert, XCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { resolveGlobalAgentDraftReview } from '@/lib/api'
import type { GlobalAgentDraftReviewRecord } from '@/shared/roadmap-domain-contracts'

export function GlobalAgentDraftReviewsPanel({
  reviews,
}: {
  reviews: GlobalAgentDraftReviewRecord[]
}) {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  const [comments, setComments] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)

  const requestedCount = useMemo(() => reviews.filter((review) => review.approvalStatus === 'REQUESTED').length, [reviews])
  const approvedCount = useMemo(() => reviews.filter((review) => review.approvalStatus === 'APPROVED').length, [reviews])
  const executedCount = useMemo(() => reviews.filter((review) => review.approvalStatus === 'EXECUTED').length, [reviews])

  async function resolveReview(review: GlobalAgentDraftReviewRecord, status: 'APPROVED' | 'REJECTED') {
    setBusy(`${review.id}:${status}`)
    setError(null)
    try {
      await resolveGlobalAgentDraftReview(review.id, {
        expectedVersion: review.approvalVersion,
        status,
        resolvedBy: 'operator',
        decisionReason: comments[review.id]?.trim() || (status === 'APPROVED'
          ? 'Approved from global draft review management surface.'
          : 'Rejected from global draft review management surface.'),
      })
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
          <div className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}
        {reviews.length === 0 ? (
          <Card className="border-dashed border-border/60 bg-card/80">
            <CardContent className="p-6 text-sm text-muted-foreground">
              No global agent draft reviews yet.
            </CardContent>
          </Card>
        ) : (
          reviews.map((review) => {
            const canResolve = review.approvalStatus === 'REQUESTED'
            return (
              <Card key={review.id} className="border-border/70 bg-card/95 shadow-sm">
                <CardHeader className="gap-2 border-b">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                      <CardTitle className="truncate text-base">{review.proposedAgentName}</CardTitle>
                      <CardDescription className="mt-1">
                        {review.id} · v{review.approvalVersion} · {new Date(review.requestedAt).toLocaleString()}
                      </CardDescription>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant={review.approvalStatus === 'REQUESTED' ? 'default' : 'secondary'}>{review.approvalStatus}</Badge>
                      <Badge variant={review.fitBand === 'blocked' ? 'destructive' : review.fitBand === 'review' ? 'secondary' : 'outline'}>
                        fit {review.fitScore}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 pt-4">
                  <div className="grid gap-3 lg:grid-cols-3">
                    <ReviewBlock title="Capability" value={review.requestedCapability} />
                    <ReviewBlock title="Boundary" value={review.roleBoundary} />
                    <ReviewBlock title="Tools" value={review.requiredTools.length > 0 ? review.requiredTools.join(', ') : 'No explicit tools'} />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline">requested by {review.requestedBy}</Badge>
                    {review.resolvedBy ? <Badge variant="outline">resolved by {review.resolvedBy}</Badge> : null}
                    {review.executedAgentId ? <Badge variant="outline">agent {review.executedAgentId}</Badge> : null}
                  </div>

                  <div className="space-y-2 text-sm text-muted-foreground">
                    {review.reason ? <p>{review.reason}</p> : null}
                    {review.decisionReason ? <p>{review.decisionReason}</p> : null}
                    {review.fitReasons.length > 0 ? (
                      <ul className="list-inside list-disc space-y-1">
                        {review.fitReasons.slice(0, 4).map((reason) => (
                          <li key={reason}>{reason}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>

                  <Textarea
                    value={comments[review.id] ?? ''}
                    onChange={(event) => setComments((current) => ({ ...current, [review.id]: event.currentTarget.value }))}
                    placeholder="Decision reason"
                    className="min-h-20"
                    disabled={!canResolve}
                  />

                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" disabled={!canResolve || busy === `${review.id}:APPROVED`} onClick={() => void resolveReview(review, 'APPROVED')}>
                      {busy === `${review.id}:APPROVED` ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                      Approve
                    </Button>
                    <Button type="button" size="sm" variant="outline" disabled={!canResolve || busy === `${review.id}:REJECTED`} onClick={() => void resolveReview(review, 'REJECTED')}>
                      {busy === `${review.id}:REJECTED` ? <Loader2 className="size-4 animate-spin" /> : <XCircle className="size-4" />}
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
              <ClipboardCheck className="size-4 text-primary" />
              Global review gate
            </CardTitle>
            <CardDescription>Manual Nuwa draft reviews stay visible after approval and execution.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            <Metric label="Requested" value={requestedCount} />
            <Metric label="Approved" value={approvedCount} />
            <Metric label="Executed" value={executedCount} />
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
              <ShieldAlert className="mr-2 inline size-4" />
              This surface does not assign tasks, enqueue runs, or dispatch runners.
            </div>
          </CardContent>
        </Card>
      </aside>
    </div>
  )
}

function ReviewBlock({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-md border bg-background px-3 py-2">
      <div className="text-[11px] font-medium uppercase text-muted-foreground">{title}</div>
      <div className="mt-1 line-clamp-3 text-sm">{value}</div>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border bg-background px-3 py-2">
      <div className="text-[11px] uppercase text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold">{value}</div>
    </div>
  )
}
