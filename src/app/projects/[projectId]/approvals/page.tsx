import { notFound } from 'next/navigation'

import { ProjectApprovalsPanel } from '@/components/project-approvals-panel'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ProjectWorkspaceShell } from '@/components/project-workspace-shell'
import { getProjectWorkspaceHeader, listProjectWorkspaceApprovals, listProjectWorkspaceTasks } from '@/server/project-workspace'

export const dynamic = 'force-dynamic'

export default async function ProjectApprovalsPage({
  params,
}: {
  params: Promise<{ projectId: string }>
}) {
  const { projectId } = await params
  const header = await getProjectWorkspaceHeader(projectId)
  if (!header) notFound()
  const [approvals, tasks] = await Promise.all([
    listProjectWorkspaceApprovals(projectId),
    listProjectWorkspaceTasks(projectId),
  ])

  return (
    <ProjectWorkspaceShell header={header} activeSection="approvals">
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle>Approval Center</CardTitle>
          <CardDescription>把 pending approval 从技术回调变成可恢复、可审计的用户界面。</CardDescription>
        </CardHeader>
      </Card>
      <div className="mt-4">
        <ProjectApprovalsPanel projectId={projectId} tasks={tasks} approvals={approvals} />
      </div>
    </ProjectWorkspaceShell>
  )
}
