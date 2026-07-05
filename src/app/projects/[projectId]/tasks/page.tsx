import { notFound } from 'next/navigation'

import { ProjectTasksPanel } from '@/components/project-tasks-panel'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ProjectWorkspaceShell } from '@/components/project-workspace-shell'
import { getProjectWorkspaceHeader, listProjectWorkspaceTasks } from '@/server/project-workspace'

export const dynamic = 'force-dynamic'

export default async function ProjectTasksPage({
  params,
}: {
  params: Promise<{ projectId: string }>
}) {
  const { projectId } = await params
  const header = await getProjectWorkspaceHeader(projectId)
  if (!header) notFound()
  const tasks = await listProjectWorkspaceTasks(projectId)

  return (
    <ProjectWorkspaceShell header={header} activeSection="tasks">
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle>Task execution loop</CardTitle>
          <CardDescription>任务页可以直接创建任务、领取 ready task、完成 running task。</CardDescription>
        </CardHeader>
      </Card>
      <div className="mt-4">
        <ProjectTasksPanel projectId={projectId} tasks={tasks} />
      </div>
    </ProjectWorkspaceShell>
  )
}
