import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'

type ProjectPageParams = {
  id: string
}

const PROJECT_TRANSITIONS = [
  'DRAFT',
  'DISCOVERY',
  'PLANNING',
  'EXECUTING',
  'VERIFYING',
  'AWAITING_APPROVAL',
  'DEPLOYING',
  'COMPLETED',
  'PAUSED',
  'FAILED',
  'TERMINATED',
] as const

export default async function ProjectTransitionsPage({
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
        title={`Transitions not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Status', value: 'Missing', detail: 'No project context available.' },
          { label: 'Transitions', value: 'Missing', detail: 'No project context available.' },
          { label: 'API', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['transitions', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} transitions`}
      description="Inspect the project status machine and the POST-only transition route used to move it forward."
      metrics={[
        { label: 'Current status', value: project.status, detail: `Version ${project.version}` },
        { label: 'Allowed', value: String(PROJECT_TRANSITIONS.length), detail: 'Status options' },
        { label: 'API route', value: 'Ready', detail: 'Use the POST transition endpoint' },
        { label: 'Scope', value: 'Project', detail: 'State machine control surface' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/transitions`, label: 'Transitions API' },
        { href: `/projects/${encodeURIComponent(projectId)}/readiness`, label: 'Open readiness' },
      ]}
      jumpLinks={[
        { href: '#status', label: 'Status' },
        { href: '#states', label: 'States' },
      ]}
      chips={['transitions', 'status machine', 'project state', 'api route']}
      note="This page is read-only by design; state changes still go through the POST transition API."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="status" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Status</div>
          <div className="mt-2 text-lg font-semibold">{project.status}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{project.goal}</p>
        </section>

        <section id="states" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">States</div>
          <div className="mt-2 text-lg font-semibold">{PROJECT_TRANSITIONS.length} state option(s)</div>
          <div className="mt-4 flex flex-wrap gap-2">
            {PROJECT_TRANSITIONS.map((state) => (
              <span key={state} className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] text-primary">
                {state}
              </span>
            ))}
          </div>
        </section>
      </div>

      <section className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Controls</div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={`/api/projects/${encodeURIComponent(projectId)}/transitions`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Transitions API
          </Link>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/readiness`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open readiness
          </Link>
        </div>
      </section>
    </ConsolePageShell>
  )
}
