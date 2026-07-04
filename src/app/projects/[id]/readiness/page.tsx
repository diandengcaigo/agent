import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getProjectReadiness } from '@/server/readiness-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectReadinessPage({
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
        title={`Readiness not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Readiness', value: 'Missing', detail: 'No project context available.' },
          { label: 'Coverage', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['readiness', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const readiness = await getProjectReadiness(projectId)

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} readiness`}
      description="Review the overall project readiness gate before allowing execution to proceed."
      metrics={[
        { label: 'Status', value: readiness.status, detail: readiness.reason ?? readiness.nextStep },
        { label: 'Capabilities', value: String(readiness.requiredCapabilities), detail: `${readiness.satisfiedRequiredCapabilities} satisfied` },
        { label: 'Coverage', value: `${readiness.coverageSummary.satisfied}/${readiness.coverageSummary.required}`, detail: `${readiness.coverageSummary.unassigned} unassigned` },
        { label: 'Blockers', value: String(readiness.blockers.length), detail: readiness.blockers[0] ?? 'None' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/readiness`, label: 'Readiness JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/team-charter`, label: 'Open team charter' },
        { href: `/projects/${encodeURIComponent(projectId)}/team-domain`, label: 'Open team domain' },
      ]}
      jumpLinks={[
        { href: '#readiness', label: 'Readiness' },
        { href: '#coverage', label: 'Coverage' },
      ]}
      chips={['readiness', 'coverage', 'launch gate', 'team charter']}
      note="This page is the launch gate summary the plan calls for: it must be green before execution starts."
    >
      <div className="grid gap-4 lg:grid-cols-2">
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

        <section id="coverage" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Coverage</div>
          <div className="mt-2 text-lg font-semibold">
            {readiness.satisfiedRequiredCapabilities}/{readiness.requiredCapabilities} required
          </div>
          <div className="mt-4 space-y-2">
            {readiness.capabilityCoverage.map((item) => (
              <div key={item.capability} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2 text-sm">
                <div className="font-medium">{item.capability}</div>
                <div className="text-xs text-muted-foreground">{item.status} · {item.ownerAgentId ?? 'unassigned'}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </ConsolePageShell>
  )
}
