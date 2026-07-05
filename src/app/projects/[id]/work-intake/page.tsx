import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getWorkIntakeReadiness, listWorkIntakeItems } from '@/server/work-intake-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectWorkIntakePage({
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
        title={`Work intake not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Intake', value: 'Missing', detail: 'No project context available.' },
          { label: 'Open items', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['work intake', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const [readiness, items] = await Promise.all([getWorkIntakeReadiness(projectId), listWorkIntakeItems(projectId)])

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} work intake`}
      description="Review incoming work items, owners, cadence, and the readiness gate for execution."
      metrics={[
        { label: 'Status', value: readiness.status, detail: readiness.reason ?? readiness.nextStep },
        { label: 'Items', value: String(readiness.totalItems), detail: `${readiness.openItems} open` },
        { label: 'Highest priority', value: readiness.highestPriority ?? 'None', detail: readiness.cadence ?? 'No cadence' },
        { label: 'Blockers', value: String(readiness.blockers.length), detail: readiness.blockers[0] ?? 'None' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/projects/${encodeURIComponent(projectId)}/requirements`, label: 'Open requirements' },
        { href: `/projects/${encodeURIComponent(projectId)}/team-domain`, label: 'Open team domain' },
        { href: `/projects/${encodeURIComponent(projectId)}/readiness`, label: 'Open readiness' },
        { href: `/projects/${encodeURIComponent(projectId)}/quality-gate`, label: 'Open quality gate' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/work-intake`, label: 'Work intake JSON' },
      ]}
      jumpLinks={[
        { href: '#items', label: 'Items' },
        { href: '#readiness', label: 'Readiness' },
        { href: '#handoff', label: 'Handoff' },
      ]}
      chips={['work intake', 'cadence', 'priority', 'execution gate']}
      note="This page is the intake queue that feeds execution; P0 items without owners should block readiness."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="items" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Items</div>
          <div className="mt-2 text-lg font-semibold">{items.length} intake item(s)</div>
          <div className="mt-4 space-y-2">
            {items.map((item) => (
              <article key={item.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm font-medium">{item.title}</div>
                  <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                    {item.status}
                  </span>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  {item.priority} · {item.cadence} · {item.sourceType}
                </div>
                <div className="mt-2 text-xs text-muted-foreground">{item.ownerId ?? 'Unassigned'}</div>
              </article>
            ))}
            {items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                No intake items yet.
              </div>
            ) : null}
          </div>
        </section>

        <section id="readiness" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Readiness</div>
          <div className="mt-2 text-lg font-semibold">{readiness.status}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{readiness.nextStep}</p>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            {readiness.blockers.length > 0 ? (
              readiness.blockers.map((blocker) => (
                <li key={blocker} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
                  {blocker}
                </li>
              ))
            ) : (
              <li className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">No current blockers.</li>
            )}
          </ul>
        </section>
      </div>

      <section id="handoff" className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Execution handoff</div>
        <div className="mt-2 text-lg font-semibold">Route ready work into the next gate</div>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Intake should only turn into execution after the team domain and readiness views agree that the project can absorb the work.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/team-domain`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Team domain
          </Link>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/readiness`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Readiness
          </Link>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/quality-gate`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Quality gate
          </Link>
        </div>
      </section>
    </ConsolePageShell>
  )
}
