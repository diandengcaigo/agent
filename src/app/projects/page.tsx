import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { listProjects } from '@/server/project-service'

export default async function ProjectsPage() {
  const projects = await listProjects()

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title="Project index"
      description="All PAAC projects, with entry points to the creation wizard and project dashboard."
      metrics={[
        { label: 'Projects', value: String(projects.length), detail: 'Tracked projects' },
        { label: 'Latest', value: projects[0]?.name ?? 'None', detail: projects[0]?.goal ?? 'No projects yet' },
        { label: 'Wizard', value: 'Available', detail: 'Create a new project with guided setup' },
        { label: 'Dashboard', value: 'Available', detail: 'Open an individual project control surface' },
      ]}
      actions={[
        { href: '/projects/new', label: 'Open project wizard', tone: 'primary' },
        { href: '/management', label: 'Management home' },
      ]}
      jumpLinks={[{ href: '/api/projects', label: 'Projects JSON' }]}
      chips={['project index', 'wizard', 'dashboard', 'p0']}
      note="Use the wizard to create a project, then open its dashboard for deeper work."
    >
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {projects.length > 0 ? (
          projects.map((project) => (
            <article key={project.id} className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold">{project.name}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{project.id}</div>
                </div>
                <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                  v{project.version}
                </span>
              </div>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{project.goal}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href={`/projects/${encodeURIComponent(project.id)}`}
                  className="rounded-full border border-primary/20 bg-primary px-3 py-1.5 text-xs text-primary-foreground shadow-sm shadow-primary/15 transition hover:-translate-y-0.5 hover:brightness-105"
                >
                  Open dashboard
                </Link>
                <Link
                  href={`/projects/${encodeURIComponent(project.id)}/workspace`}
                  className="surface-panel-soft rounded-full px-3 py-1.5 text-xs text-muted-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-primary/5 hover:text-foreground"
                >
                  Workspace
                </Link>
                <Link
                  href={`/projects/${encodeURIComponent(project.id)}/tasks`}
                  className="surface-panel-soft rounded-full px-3 py-1.5 text-xs text-muted-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-primary/5 hover:text-foreground"
                >
                  Tasks
                </Link>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                <Link href={`/projects/${encodeURIComponent(project.id)}/requirements`} className="transition hover:text-foreground">
                  Requirements
                </Link>
                <span aria-hidden="true">·</span>
                <Link href={`/projects/${encodeURIComponent(project.id)}/artifacts`} className="transition hover:text-foreground">
                  Artifacts
                </Link>
                <span aria-hidden="true">·</span>
                <Link href={`/projects/${encodeURIComponent(project.id)}/worker-console`} className="transition hover:text-foreground">
                  Worker console
                </Link>
              </div>
            </article>
          ))
        ) : (
          <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
            No projects exist yet. Open the wizard to create one.
          </div>
        )}
      </div>
    </ConsolePageShell>
  )
}
