import { inArray } from 'drizzle-orm'

import { ConsolePageShell } from '@/components/console-page-shell'
import { db, schema } from '@/db/client'
import { listProjectTasks } from '@/server/paac-task-service'
import { getProject } from '@/server/project-service'

type ProjectPageParams = {
  id: string
}

const TASK_COLUMNS = ['READY', 'RUNNING', 'WAITING_DEPENDENCY', 'COMPLETED', 'CANCELLED'] as const

export default async function ProjectTasksPage({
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
        title={`Tasks not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Tasks', value: '0', detail: 'No project context available.' },
          { label: 'Dependencies', value: '0', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['task board', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const tasks = await listProjectTasks(projectId)
  const taskIds = tasks.map((task) => task.id)
  const dependencyRows = taskIds.length
    ? await db.query.projectTaskDependencies.findMany({
        where: inArray(schema.projectTaskDependencies.taskId, taskIds),
      })
    : []

  const dependencyMap = new Map<string, string[]>()
  for (const row of dependencyRows) {
    const current = dependencyMap.get(row.taskId) ?? []
    current.push(row.dependsOnTaskId)
    dependencyMap.set(row.taskId, current)
  }

  const groupedTasks = new Map((TASK_COLUMNS as readonly string[]).map((status) => [status, [] as typeof tasks]))
  for (const task of tasks) {
    const bucket = groupedTasks.get(task.status as (typeof TASK_COLUMNS)[number])
    if (bucket) bucket.push(task)
  }

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} tasks`}
      description="Task board and dependency map for the current project."
      metrics={[
        { label: 'Total', value: String(tasks.length), detail: 'Project task count' },
        { label: 'Ready', value: String(groupedTasks.get('READY')?.length ?? 0), detail: 'Claimable tasks' },
        { label: 'Blocked', value: String(groupedTasks.get('WAITING_DEPENDENCY')?.length ?? 0), detail: 'Waiting on dependencies' },
        { label: 'Completed', value: String(groupedTasks.get('COMPLETED')?.length ?? 0), detail: 'Finished tasks' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/projects/${encodeURIComponent(projectId)}/tasks/dag`, label: 'Open task DAG' },
        { href: `/projects/${encodeURIComponent(projectId)}/task-results`, label: 'Open task result reports' },
        { href: `/projects/${encodeURIComponent(projectId)}/workspace`, label: 'Open workspace' },
        { href: `/projects/${encodeURIComponent(projectId)}/worker-console`, label: 'Open worker console' },
        { href: `/projects/${encodeURIComponent(projectId)}/artifacts`, label: 'Open artifacts' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/tasks`, label: 'Tasks JSON' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/tasks/claim`, label: 'Claim API' },
      ]}
      jumpLinks={TASK_COLUMNS.map((status) => ({ href: `#${status.toLowerCase()}`, label: status }))}
      chips={['task board', 'dependency graph', 'claim', 'complete']}
      note="This page shows the current project task board in status lanes and exposes dependency relationships explicitly."
    >
      <div className="grid gap-4 xl:grid-cols-5">
        {TASK_COLUMNS.map((status) => {
          const laneTasks = groupedTasks.get(status) ?? []
          return (
            <section key={status} id={status.toLowerCase()} className="rounded-[18px] border border-border/60 bg-background/70 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{status}</div>
                  <div className="mt-1 text-lg font-semibold">{laneTasks.length}</div>
                </div>
              </div>
              <div className="mt-4 space-y-3">
                {laneTasks.length > 0 ? (
                  laneTasks.map((task) => (
                    <article key={task.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                      <div className="text-sm font-medium">{task.title}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{task.kind}</div>
                      <div className="mt-2 text-xs text-muted-foreground">{task.assigneeAgentId ?? 'Unassigned'}</div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {(dependencyMap.get(task.id) ?? []).length > 0 ? (
                          dependencyMap.get(task.id)!.map((dependencyId) => (
                            <span
                              key={`${task.id}:${dependencyId}`}
                              className="rounded-full bg-primary/10 px-2 py-1 text-[10px] text-primary"
                            >
                              depends on {dependencyId}
                            </span>
                          ))
                        ) : (
                          <span className="rounded-full bg-muted px-2 py-1 text-[10px] text-muted-foreground">
                            no dependencies
                          </span>
                        )}
                      </div>
                    </article>
                  ))
                ) : (
                  <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                    No tasks in this lane.
                  </div>
                )}
              </div>
            </section>
          )
        })}
      </div>
    </ConsolePageShell>
  )
}
