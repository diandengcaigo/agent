import { inArray } from 'drizzle-orm'

import { ConsolePageShell } from '@/components/console-page-shell'
import { ProjectTaskDagDiagram } from '@/components/project-task-dag-diagram'
import { db, schema } from '@/db/client'
import { getProject } from '@/server/project-service'
import { listProjectTasks } from '@/server/paac-task-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectTaskDagPage({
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
        title={`Task DAG not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Tasks', value: '0', detail: 'No project context available.' },
          { label: 'Edges', value: '0', detail: 'No DAG available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['task dag', 'missing']}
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

  const taskById = new Map(tasks.map((task) => [task.id, task]))
  const nodes = tasks.map((task) => {
    const label = escapeMermaidLabel(`${task.title} [${task.status}]`)
    return `${toNodeId(task.id)}["${label}"]`
  })
  const edges = dependencyRows.map((row) => `${toNodeId(row.dependsOnTaskId)} --> ${toNodeId(row.taskId)}`)
  const source = ['flowchart TD', ...nodes.map((node) => `  ${node}`), ...edges.map((edge) => `  ${edge}`)].join('\n')

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} task DAG`}
      description="A dependency graph for the current project's tasks."
      metrics={[
        { label: 'Tasks', value: String(tasks.length), detail: 'Nodes in the DAG' },
        { label: 'Edges', value: String(dependencyRows.length), detail: 'Dependency links' },
        { label: 'Ready', value: String(tasks.filter((task) => task.status === 'READY').length), detail: 'Claimable nodes' },
        { label: 'Blocked', value: String(tasks.filter((task) => task.status === 'WAITING_DEPENDENCY').length), detail: 'Waiting on upstream tasks' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/projects/${encodeURIComponent(projectId)}/tasks`, label: 'Back to tasks' },
        { href: `/projects/${encodeURIComponent(projectId)}/workspace`, label: 'Open workspace' },
        { href: `/projects/${encodeURIComponent(projectId)}/worker-console`, label: 'Open worker console' },
        { href: `/projects/${encodeURIComponent(projectId)}/artifacts`, label: 'Open artifacts' },
        { href: `/projects/${encodeURIComponent(projectId)}/task-results`, label: 'Open task results' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/tasks`, label: 'Tasks JSON' },
      ]}
      chips={['task dag', 'dependency graph', 'mermaid']}
      note="This DAG is derived from project task dependencies and rendered with Mermaid."
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.6fr)]">
        <ProjectTaskDagDiagram source={source} />
        <aside className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Nodes</div>
          <div className="mt-3 space-y-2">
            {tasks.map((task) => (
              <article key={task.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="text-sm font-medium">{task.title}</div>
                <div className="mt-1 text-xs text-muted-foreground">{task.status} · {task.kind}</div>
                <div className="mt-2 text-xs text-muted-foreground">
                  Dependencies: {(dependencyRows.filter((row) => row.taskId === task.id).map((row) => taskById.get(row.dependsOnTaskId)?.title ?? row.dependsOnTaskId)).join(', ') || 'None'}
                </div>
              </article>
            ))}
          </div>
        </aside>
      </div>
    </ConsolePageShell>
  )
}

function toNodeId(id: string): string {
  return `n_${id.replace(/[^a-zA-Z0-9_]/g, '_')}`
}

function escapeMermaidLabel(value: string): string {
  return value.replaceAll('"', '\\"')
}
