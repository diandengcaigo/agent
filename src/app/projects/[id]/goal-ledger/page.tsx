import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getGoalGraph } from '@/server/goal-ledger-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectGoalLedgerPage({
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
        title={`Goal ledger not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Goals', value: 'Missing', detail: 'No project context available.' },
          { label: 'Drift', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['goal ledger', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const graph = await getGoalGraph(projectId)

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} goal ledger`}
      description="Track project goals, rewrites, and drift so the plan stays tied to the actual project state."
      metrics={[
        { label: 'Goals', value: String(graph.summary.totalGoals), detail: `${graph.summary.activeGoals} active` },
        { label: 'Drift state', value: graph.summary.driftState, detail: `${graph.summary.openDrifts} open drift(s)` },
        { label: 'Completed', value: String(graph.summary.completedGoals), detail: `${graph.summary.supersededGoals} superseded` },
        { label: 'Blocked', value: String(graph.summary.blockedGoals), detail: graph.summary.blockers[0] ?? 'None' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/goal-ledger`, label: 'Goal ledger JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/world-state`, label: 'Open world state' },
        { href: `/projects/${encodeURIComponent(projectId)}/transitions`, label: 'Open transitions' },
      ]}
      jumpLinks={[
        { href: '#summary', label: 'Summary' },
        { href: '#goals', label: 'Goals' },
        { href: '#drift', label: 'Drift' },
      ]}
      chips={['goal ledger', 'drift', 'rewrites', 'project state']}
      note="The goal ledger is the project truth surface for intent drift and goal rewrites."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="summary" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Summary</div>
          <div className="mt-2 text-lg font-semibold">{graph.summary.driftState}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {graph.summary.blockers.length > 0 ? graph.summary.blockers[0] : 'No goal drift detected.'}
          </p>
        </section>

        <section id="goals" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Goals</div>
          <div className="mt-2 text-lg font-semibold">{graph.nodes.length} goal(s)</div>
          <div className="mt-4 space-y-2">
            {graph.nodes.slice(0, 8).map((node) => (
              <article key={node.goal.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm font-medium">{node.goal.title}</div>
                  <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                    {node.goal.status}
                  </span>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">{node.goal.kind}</div>
                <div className="mt-2 text-xs text-muted-foreground">{node.goal.description}</div>
              </article>
            ))}
          </div>
        </section>
      </div>

      <section id="drift" className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Drift</div>
        <div className="mt-2 text-lg font-semibold">{graph.driftEvents.length} event(s)</div>
        <div className="mt-4 space-y-2">
          {graph.driftEvents.slice(0, 8).map((event) => (
            <article key={event.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="text-sm font-medium">{event.reason}</div>
                <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                  {event.status}
                </span>
              </div>
              <div className="mt-2 text-xs text-muted-foreground">
                {event.driftType} · {event.severity}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Controls</div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={`/api/projects/${encodeURIComponent(projectId)}/goal-ledger`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Goal ledger JSON
          </Link>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/world-state`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open world state
          </Link>
        </div>
      </section>
    </ConsolePageShell>
  )
}
