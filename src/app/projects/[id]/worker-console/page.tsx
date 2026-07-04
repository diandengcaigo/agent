import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getPaacWorkerRegistrySnapshot } from '@/server/paac-worker-registry'
import { getPaacWorkerRouterSummary } from '@/server/paac-worker-router'
import { getPaacWorkspaceManagerSummary } from '@/server/paac-workspace-manager'

import { ProjectWorkerConsolePanel } from './project-worker-console-panel'

type ProjectPageParams = {
  id: string
}

export default async function ProjectWorkerConsolePage({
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
        title={`Worker console not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Workers', value: '0', detail: 'No project context available.' },
          { label: 'Tasks', value: '0', detail: 'No project context available.' },
          { label: 'Workspace', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['worker-console', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const [registry, workspace, router] = await Promise.all([
    getPaacWorkerRegistrySnapshot(),
    getPaacWorkspaceManagerSummary(projectId).catch(() => null),
    getPaacWorkerRouterSummary(projectId).catch(() => null),
  ])

  return (
    <ProjectWorkerConsolePanel
      projectId={projectId}
      projectName={project.name}
      workerIds={registry.workers.map((worker) => worker.id)}
      registry={registry.summary}
      routerSummary={router}
      workspaceSummary={workspace}
    />
  )
}
