import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getTeamDomainSummary } from '@/server/team-domain-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectTeamDomainPage({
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
        title={`Team domain not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Domain', value: 'Missing', detail: 'No project context available.' },
          { label: 'Leadership', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['team domain', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const summary = await getTeamDomainSummary(projectId)

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} team domain`}
      description="Review charter, leadership, and staffing readiness before handing work to execution."
      metrics={[
        { label: 'Status', value: summary.status, detail: summary.reason ?? summary.nextStep },
        { label: 'Blockers', value: String(summary.blockers.length), detail: summary.blockers[0] ?? 'None' },
        { label: 'Charter', value: summary.teamCharterReadiness.status, detail: summary.teamCharterReadiness.reason ?? 'Team charter ready' },
        { label: 'Staffing', value: summary.staffing.status, detail: summary.staffing.reason ?? 'Staffing ready' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/projects/${encodeURIComponent(projectId)}/requirements`, label: 'Open requirements' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/team-domain`, label: 'Team domain JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/team-charter`, label: 'Open team charter' },
        { href: `/projects/${encodeURIComponent(projectId)}/leadership`, label: 'Open leadership' },
        { href: `/projects/${encodeURIComponent(projectId)}/work-intake`, label: 'Open work intake' },
        { href: `/projects/${encodeURIComponent(projectId)}/readiness`, label: 'Open readiness' },
        { href: `/projects/${encodeURIComponent(projectId)}/quality-gate`, label: 'Open quality gate' },
      ]}
      jumpLinks={[
        { href: '#gates', label: 'Gates' },
        { href: '#charter', label: 'Charter' },
        { href: '#coverage', label: 'Coverage' },
        { href: '#startup', label: 'Startup strategy' },
      ]}
      chips={['team domain', 'charter', 'leadership', 'staffing']}
      note="This page is the project's operating boundary: it shows whether the team, charter, and staffing are ready to accept work."
    >
      <section id="gates" className="grid gap-4 lg:grid-cols-3">
        {summary.gates.map((gate) => (
          <article key={gate.key} className="rounded-[18px] border border-border/60 bg-background/70 p-4">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{gate.title}</div>
            <div className="mt-2 text-lg font-semibold">{gate.status}</div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{gate.nextStep}</p>
            {gate.reason ? <div className="mt-2 text-xs text-muted-foreground">{gate.reason}</div> : null}
          </article>
        ))}
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section id="charter" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Charter</div>
          <div className="mt-2 text-lg font-semibold">{summary.teamCharter?.teamName ?? 'Missing charter'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{summary.teamCharter?.mission ?? 'No mission recorded.'}</p>
          <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <dt>Owner</dt>
              <dd className="text-right text-foreground">{summary.teamCharter?.ownerId ?? 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Outcome contract</dt>
              <dd className="max-w-[60%] text-right text-foreground">{summary.teamCharter?.outcomeContract ?? 'None'}</dd>
            </div>
          </dl>
        </section>

        <section id="coverage" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Coverage</div>
          <div className="mt-2 text-lg font-semibold">
            {summary.capabilityCoverage.filter((item) => item.required).length} required capability(s)
          </div>
          <div className="mt-4 space-y-2">
            {summary.capabilityCoverage.slice(0, 6).map((item) => (
              <div key={item.capability} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2 text-sm">
                <div className="font-medium">{item.capability}</div>
                <div className="text-xs text-muted-foreground">{item.status} · {item.ownerAgentId ?? 'unassigned'}</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section id="startup" className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Startup strategy</div>
        <div className="mt-4 flex flex-wrap gap-2">
          {summary.startupStrategy.map((step) => (
            <span key={step} className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] text-primary">
              {step}
            </span>
          ))}
        </div>
      </section>
    </ConsolePageShell>
  )
}
