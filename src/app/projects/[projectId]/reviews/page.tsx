import { notFound } from 'next/navigation'
import { ClipboardCheck } from 'lucide-react'

import { ProjectReviewQueuePanel } from '@/components/project-review-queue-panel'
import { ProjectWorkspaceShell } from '@/components/project-workspace-shell'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getProjectWorkspaceHeader } from '@/server/project-workspace'
import { listProjectReviewQueue } from '@/server/project-review-service'

export const dynamic = 'force-dynamic'

export default async function ProjectReviewsPage({
  params,
}: {
  params: Promise<{ projectId: string }>
}) {
  const { projectId } = await params
  const header = await getProjectWorkspaceHeader(projectId)
  if (!header) notFound()
  const reviewQueue = await listProjectReviewQueue(projectId)

  return (
    <ProjectWorkspaceShell header={header} activeSection="reviews">
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="size-4 text-primary" />
            Review and evidence queue
          </CardTitle>
          <CardDescription>
            WP3 turns review decisions into a project-scoped queue with evidence references, approval blockers, and structured resolution events.
          </CardDescription>
        </CardHeader>
      </Card>

      <div className="mt-4">
        <ProjectReviewQueuePanel projectId={projectId} reviewQueue={reviewQueue} />
      </div>
    </ProjectWorkspaceShell>
  )
}
