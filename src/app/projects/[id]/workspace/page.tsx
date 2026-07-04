import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getPaacWorkspaceManagerSummary } from '@/server/paac-workspace-manager'
import { getProjectSideEffectLedgerSummary } from '@/server/project-side-effect-ledger'

import { ProjectWorkspacePanel } from './project-workspace-panel'

type ProjectPageParams = {
  id: string
}

export default async function ProjectWorkspacePage({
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
        title={`Workspace not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Workspace', value: 'Missing', detail: 'No project context available.' },
          { label: 'Binding', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['workspace', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const summary = await getPaacWorkspaceManagerSummary(projectId).catch(() => null)
  const sideEffectSummary = await getProjectSideEffectLedgerSummary(projectId).catch(() => null)

  return (
    <ProjectWorkspacePanel
      projectId={projectId}
      projectName={project.name}
      primaryConversationId={project.primaryConversationId}
      summary={summary}
      sideEffectSummary={sideEffectSummary}
    />
  )
}
