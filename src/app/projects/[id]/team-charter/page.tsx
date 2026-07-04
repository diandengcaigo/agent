import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getTeamCharterReadiness } from '@/server/team-charter-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectTeamCharterPage({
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
        title={`Team charter not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Charter', value: 'Missing', detail: 'No project context available.' },
          { label: 'Coverage', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['team charter', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const snapshot = await getTeamCharterReadiness(projectId)

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} team charter`}
      description="Inspect the charter, exit criteria, and capability coverage that must exist before launch."
      metrics={[
        { label: 'Status', value: snapshot.readiness.status, detail: snapshot.readiness.reason ?? 'Team charter ready' },
        { label: 'Capabilities', value: String(snapshot.readiness.totalRequiredCapabilities), detail: `${snapshot.readiness.satisfiedRequiredCapabilities} satisfied` },
        { label: 'Missing', value: String(snapshot.readiness.missingCapabilities.length), detail: snapshot.readiness.missingCapabilities[0] ?? 'None' },
        { label: 'Coverage', value: `${snapshot.readiness.coverageSummary.satisfied}/${snapshot.readiness.coverageSummary.required}`, detail: 'Required coverage' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/team-charter`, label: 'Team charter JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/team-domain`, label: 'Open team domain' },
        { href: `/projects/${encodeURIComponent(projectId)}/leadership`, label: 'Open leadership' },
      ]}
      jumpLinks={[
        { href: '#charter', label: 'Charter' },
        { href: '#coverage', label: 'Coverage' },
        { href: '#criteria', label: 'Exit criteria' },
      ]}
      chips={['team charter', 'capability coverage', 'exit criteria', 'readiness']}
      note="The team charter page is the source of truth for ownership and launch gating at the project boundary."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="charter" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Charter</div>
          <div className="mt-2 text-lg font-semibold">{snapshot.teamCharter?.teamName ?? 'Missing charter'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{snapshot.teamCharter?.mission ?? 'No mission recorded.'}</p>
          <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <dt>Owner</dt>
              <dd className="text-right text-foreground">{snapshot.teamCharter?.ownerId ?? 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Authority summary</dt>
              <dd className="max-w-[60%] text-right text-foreground">{snapshot.teamCharter?.authoritySummary ?? 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Outcome contract</dt>
              <dd className="max-w-[60%] text-right text-foreground">{snapshot.teamCharter?.outcomeContract ?? 'None'}</dd>
            </div>
          </dl>
        </section>

        <section id="criteria" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Exit criteria</div>
          <div className="mt-2 text-lg font-semibold">{snapshot.teamCharter?.exitCriteria.length ?? 0} criterion(s)</div>
          <div className="mt-4 space-y-2">
            {(snapshot.teamCharter?.exitCriteria ?? []).map((criterion) => (
              <div key={criterion} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2 text-sm text-muted-foreground">
                {criterion}
              </div>
            ))}
            {(snapshot.teamCharter?.exitCriteria.length ?? 0) === 0 ? (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                No exit criteria recorded yet.
              </div>
            ) : null}
          </div>
        </section>
      </div>

      <section id="coverage" className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Coverage</div>
        <div className="mt-4 grid gap-2 md:grid-cols-2">
          {snapshot.readiness.missingCapabilities.length > 0 ? (
            snapshot.readiness.missingCapabilities.map((capability) => (
              <div key={capability} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2 text-sm">
                Missing owner: {capability}
              </div>
            ))
          ) : (
            <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground md:col-span-2">
              All required capabilities are covered.
            </div>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/leadership`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open leadership
          </Link>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/authority`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open authority
          </Link>
        </div>
      </section>
    </ConsolePageShell>
  )
}
