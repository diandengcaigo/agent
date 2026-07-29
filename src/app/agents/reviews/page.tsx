import Link from 'next/link'
import { ClipboardCheck } from 'lucide-react'

import { GlobalAgentDraftReviewsPanel } from '@/components/global-agent-draft-reviews-panel'
import { Badge } from '@/components/ui/badge'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { listGlobalAgentDraftReviews } from '@/server/agent-draft-review-service'

export const dynamic = 'force-dynamic'

export default async function AgentDraftReviewsPage() {
  const reviews = await listGlobalAgentDraftReviews({ limit: 50 })

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-8">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Badge variant="secondary">P3 Nuwa</Badge>
            <Badge variant="outline">Review Management</Badge>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Agent draft reviews</h1>
          <p className="max-w-3xl text-sm text-muted-foreground">
            Global management surface for manual Nuwa draft reviews, approvals, and executed-agent evidence.
          </p>
        </div>
        <Link
          href="/agents/new"
          className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          New draft
        </Link>
      </div>

      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="size-4 text-primary" />
            Review queue
          </CardTitle>
          <CardDescription>
            This page centralizes global draft review decisions without assigning tasks, enqueuing runs, or dispatching any runner.
          </CardDescription>
        </CardHeader>
      </Card>

      <GlobalAgentDraftReviewsPanel reviews={reviews} />
    </div>
  )
}
