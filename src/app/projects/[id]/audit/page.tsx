import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { listProjectEvents } from '@/server/paac-event-service'
import { getProject } from '@/server/project-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectAuditPage({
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
        title={`Audit not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Events', value: '0', detail: 'No project context available.' },
          { label: 'Timeline', value: 'Missing', detail: 'Create or select a valid project id.' },
          { label: 'Status', value: 'Missing', detail: 'No audit timeline available.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['audit timeline', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const events = await listProjectEvents(projectId)

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} audit`}
      description="Project event timeline and audit trail."
      metrics={[
        { label: 'Events', value: String(events.length), detail: 'Project event count' },
        { label: 'Latest type', value: events[events.length - 1]?.type ?? 'None', detail: 'Most recent event' },
        { label: 'Latest actor', value: events[events.length - 1]?.actorType ?? 'None', detail: 'Most recent actor type' },
        { label: 'Timeline', value: events.length > 0 ? 'Visible' : 'Empty', detail: 'Audit trail status' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/events`, label: 'Events JSON' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/world-state`, label: 'World state JSON' },
      ]}
      jumpLinks={[
        { href: '#timeline', label: 'Timeline' },
        { href: '#summary', label: 'Summary' },
      ]}
      chips={['audit timeline', 'project events', 'evidence']}
      note="This page shows the append-only project event stream that backs the audit trail."
    >
      <div id="summary" className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Project</div>
          <div className="mt-2 text-lg font-semibold">{project.goal}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Use this timeline to trace how the project moved through tasks, approvals, and state changes.
          </p>
        </section>
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Evidence links</div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={`/api/projects/${encodeURIComponent(projectId)}/scorecard`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Scorecard JSON
            </Link>
            <Link href={`/api/projects/${encodeURIComponent(projectId)}/readiness`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Readiness JSON
            </Link>
            <Link href={`/api/projects/${encodeURIComponent(projectId)}/workflow-ownership`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Ownership JSON
            </Link>
          </div>
        </section>
      </div>

      <section id="timeline" className="mt-4 space-y-3">
        {events.length > 0 ? (
          events.map((event) => (
            <article key={event.id} className="rounded-[18px] border border-border/60 bg-background/70 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-medium">{event.type}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{event.actorType}{event.actorId ? `:${event.actorId}` : ''}</div>
                </div>
                <div className="text-xs text-muted-foreground">{new Date(event.createdAt).toLocaleString()}</div>
              </div>
              <pre className="mt-3 overflow-x-auto rounded-2xl border border-border/60 bg-background/70 p-3 text-xs text-muted-foreground">
                {JSON.stringify(event.payload, null, 2)}
              </pre>
            </article>
          ))
        ) : (
          <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
            No project events yet.
          </div>
        )}
      </section>
    </ConsolePageShell>
  )
}
