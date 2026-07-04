import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { reconcileWorldState } from '@/server/world-state-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectWorldStatePage({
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
        title={`World state not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'World state', value: 'Missing', detail: 'No project context available.' },
          { label: 'Drift', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['world state', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const reconciliation = await reconcileWorldState(projectId)

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} world state`}
      description="Track desired and observed world state so drift is visible before it turns into a release issue."
      metrics={[
        { label: 'State', value: reconciliation.summary.reconciliationState, detail: `${reconciliation.summary.total} item(s)` },
        { label: 'Desired', value: String(reconciliation.summary.desired), detail: 'Desired items' },
        { label: 'Observed', value: String(reconciliation.summary.observed), detail: 'Observed items' },
        { label: 'Drifted', value: String(reconciliation.summary.drifted), detail: 'Drifted items' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/world-state`, label: 'World state JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/goal-ledger`, label: 'Open goal ledger' },
        { href: `/projects/${encodeURIComponent(projectId)}/transitions`, label: 'Open transitions' },
      ]}
      jumpLinks={[
        { href: '#summary', label: 'Summary' },
        { href: '#items', label: 'Items' },
      ]}
      chips={['world state', 'drift', 'desired state', 'observed state']}
      note="The world state page keeps the project's external reality compared with its intended state."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="summary" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Summary</div>
          <div className="mt-2 text-lg font-semibold">{reconciliation.summary.reconciliationState}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {reconciliation.summary.driftedSubjects.length > 0
              ? `Drifted subjects: ${reconciliation.summary.driftedSubjects.join(', ')}`
              : 'No drifted subjects detected.'}
          </p>
        </section>

        <section id="items" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Items</div>
          <div className="mt-2 text-lg font-semibold">{reconciliation.items.length} item(s)</div>
          <div className="mt-4 space-y-2">
            {reconciliation.items.slice(0, 8).map((item) => (
              <article key={item.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm font-medium">
                    {item.subjectType}:{item.subjectKey}
                  </div>
                  <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                    {item.reconciliationState}
                  </span>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  version {item.version} · observed {item.observedAt ?? 'none'}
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
            href={`/projects/${encodeURIComponent(projectId)}/goal-ledger`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open goal ledger
          </Link>
          <Link
            href={`/api/projects/${encodeURIComponent(projectId)}/world-state`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            World state JSON
          </Link>
        </div>
      </section>
    </ConsolePageShell>
  )
}
