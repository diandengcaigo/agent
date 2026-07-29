'use client'

import { AlertCircle, Sparkles } from 'lucide-react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { AgentDraftRecord } from '@/shared/roadmap-domain-contracts'

export function ProjectAgentGapPanel({
  projectId,
  initialGaps,
}: {
  projectId: string
  initialGaps: AgentDraftRecord[]
}) {
  const [gaps, setGaps] = useState(initialGaps)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleGenerate(gap: AgentDraftRecord) {
    setBusyId(gap.id)
    setError(null)
    try {
      const response = await fetch(`/api/projects/${projectId}/agent-gaps/proposals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gap),
      })
      if (!response.ok) {
        const body = await response.text()
        throw new Error(body || `HTTP ${response.status}`)
      }
      const body = (await response.json()) as { proposal: AgentDraftRecord }
      setGaps((current) => current.map((item) => (item.id === gap.id ? body.proposal : item)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate gap proposal')
    } finally {
      setBusyId(null)
    }
  }

  async function handleRequestReview(gap: AgentDraftRecord) {
    setBusyId(gap.id)
    setError(null)
    try {
      const response = await fetch(`/api/projects/${projectId}/agent-gaps/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestedBy: 'operator',
          reason: 'Request human review before creating a real agent.',
          proposal: gap,
        }),
      })
      if (!response.ok) {
        const body = await response.text()
        throw new Error(body || `HTTP ${response.status}`)
      }
      const body = (await response.json()) as {
        review: {
          approvalId: string
          approvalStatus: AgentDraftRecord['reviewApprovalStatus']
        }
      }
      setGaps((current) =>
        current.map((item) =>
          item.id === gap.id
            ? {
                ...item,
                reviewApprovalId: body.review.approvalId,
                reviewApprovalStatus: body.review.approvalStatus,
                approvalState:
                  body.review.approvalStatus === 'APPROVED' || body.review.approvalStatus === 'EXECUTED'
                    ? 'approved'
                    : body.review.approvalStatus === 'REJECTED' || body.review.approvalStatus === 'EXPIRED' || body.review.approvalStatus === 'CANCELLED'
                      ? 'rejected'
                      : item.approvalState,
              }
            : item,
        ),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request gap review')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Card className="border-border/70 bg-card/95 shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="size-4 text-primary" />
          Nuwa Queue Gaps
        </CardTitle>
        <CardDescription>
          Only explain missing capability coverage and generate bounded draft proposals. No agent is created, assigned, or executed in this step.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {error ? (
          <div className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            <AlertCircle className="size-4" />
            <span>{error}</span>
          </div>
        ) : null}
        {gaps.length === 0 ? (
          <div className="rounded-xl border bg-background px-3 py-3 text-sm text-muted-foreground">
            No uncovered queue gaps were detected from current ready tasks and the existing agent library.
          </div>
        ) : (
          gaps.map((gap) => (
            <div key={gap.id} className="rounded-xl border bg-background px-3 py-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-sm font-semibold">{gap.proposedAgentName}</div>
                  <div className="text-xs text-muted-foreground">Requested capability: {gap.requestedCapability}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{gap.source}</Badge>
                  <Badge variant={gap.fitBand === 'ready' ? 'default' : gap.fitBand === 'review' ? 'secondary' : 'destructive'}>
                    fit {gap.fitScore}
                  </Badge>
                  <Badge variant={gap.approvalState === 'draft' ? 'secondary' : 'outline'}>{gap.approvalState}</Badge>
                  {gap.reviewApprovalStatus ? <Badge variant="outline">review {gap.reviewApprovalStatus}</Badge> : null}
                </div>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{gap.roleBoundary}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {gap.fitReasons.map((reason) => (
                  <Badge key={reason} variant="outline">
                    {reason}
                  </Badge>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {gap.requiredTools.map((tool) => (
                  <Badge key={tool} variant="outline">
                    {tool}
                  </Badge>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <div className="text-xs text-muted-foreground">Memory scope: {gap.requiredMemoryScopes.join(', ')}</div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busyId === gap.id || gap.approvalState === 'draft' || gap.fitBand === 'blocked'}
                  onClick={() => void handleGenerate(gap)}
                >
                  {busyId === gap.id
                    ? 'Generating…'
                    : gap.approvalState === 'draft'
                      ? 'Draft ready'
                      : gap.fitBand === 'blocked'
                        ? 'Fit blocked'
                        : 'Generate draft'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busyId === gap.id || gap.approvalState !== 'draft'}
                  onClick={() => void handleRequestReview(gap)}
                >
                  {busyId === gap.id
                    ? 'Submitting…'
                    : gap.reviewApprovalStatus === 'REQUESTED' || gap.reviewApprovalStatus === 'APPROVED'
                      ? 'Review requested'
                      : 'Request review'}
                </Button>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}
