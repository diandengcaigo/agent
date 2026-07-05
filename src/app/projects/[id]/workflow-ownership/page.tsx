import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getWorkflowOwnershipGraph } from '@/server/workflow-ownership-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectWorkflowOwnershipPage({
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
        title={`Workflow ownership not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Ownership', value: 'Missing', detail: 'No project context available.' },
          { label: 'Events', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['workflow ownership', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const graph = await getWorkflowOwnershipGraph(projectId)

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} workflow ownership`}
      description="Inspect ownership claims, release events, and contention signals for the project's workflow scopes."
      metrics={[
        { label: 'Election', value: graph.summary.electionState, detail: `${graph.summary.total} ownership record(s)` },
        { label: 'Leaders', value: String(graph.summary.leaders), detail: `${graph.summary.takeoverCount} takeover(s)` },
        { label: 'Contended', value: String(graph.summary.contended), detail: `${graph.summary.expired} expired` },
        { label: 'Risk scopes', value: String(graph.summary.riskScopes.length), detail: graph.summary.riskScopes[0] ?? 'None' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/workflow-ownership`, label: 'Ownership JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/worker-console`, label: 'Open worker console' },
      ]}
      jumpLinks={[
        { href: '#ownership', label: 'Ownership' },
        { href: '#events', label: 'Events' },
      ]}
      chips={['workflow ownership', 'lease', 'fencing token', 'takeover']}
      note="Workflow ownership keeps the project's scopes single-writer and makes takeovers visible."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="ownership" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Ownership</div>
          <div className="mt-2 text-lg font-semibold">{graph.ownerships.length} record(s)</div>
          <div className="mt-4 space-y-2">
            {graph.ownerships.slice(0, 8).map((ownership) => (
              <article key={ownership.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm font-medium">
                    {ownership.scopeType}:{ownership.scopeKey}
                  </div>
                  <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                    {ownership.leaderState}
                  </span>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  owner {ownership.ownerId} · epoch {ownership.epoch} · fencing {ownership.fencingToken}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="events" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Events</div>
          <div className="mt-2 text-lg font-semibold">{graph.events.length} event(s)</div>
          <div className="mt-4 space-y-2">
            {graph.events.slice(0, 8).map((event) => (
              <article key={event.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm font-medium">{event.eventType}</div>
                  <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                    {event.ownerKind}
                  </span>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  {event.scopeType}:{event.scopeKey} · epoch {event.epoch}
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      <section className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Controls</div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={`/api/projects/${encodeURIComponent(projectId)}/workflow-ownership`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Ownership JSON
          </Link>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/worker-console`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open worker console
          </Link>
        </div>
      </section>
    </ConsolePageShell>
  )
}
