import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { listProjectTasks } from '@/server/paac-task-service'

import { TaskResultPanel } from './task-result-panel'
import type { ProjectTaskSummary } from './task-result-helpers'

type ProjectPageParams = {
  id: string
}

function toTaskSummary(task: Awaited<ReturnType<typeof listProjectTasks>>[number]): ProjectTaskSummary {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    kind: task.kind,
    status: task.status,
    assigneeAgentId: task.assigneeAgentId,
  }
}

export default async function ProjectTaskResultsPage({
  params,
}: {
  params?: Promise<ProjectPageParams>
}) {
  const resolvedParams = params ? await params : { id: 'unknown' }
  const projectId = resolvedParams.id
  const project = await getProject(projectId)

  if (!project) {
    return (
      <ConsolePageShell
        eyebrow="Projects"
        title={`Task result reports not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Tasks', value: '0', detail: 'No project context available.' },
          { label: 'Reports', value: '0', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['task-result-report', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const tasks = (await listProjectTasks(projectId)).map(toTaskSummary)

  return <TaskResultPanel projectId={projectId} projectName={project.name} tasks={tasks} />
}

