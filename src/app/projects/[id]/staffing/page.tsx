import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getStaffingReadiness, listStaffingAssignments } from '@/server/staffing-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectStaffingPage({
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
        title={`Staffing not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Staffing', value: 'Missing', detail: 'No project context available.' },
          { label: 'Assignments', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['staffing', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const [readiness, assignments] = await Promise.all([getStaffingReadiness(projectId), listStaffingAssignments(projectId)])

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} staffing`}
      description="Review staffing assignments, dependency contracts, and handover coverage before execution."
      metrics={[
        { label: 'Status', value: readiness.status, detail: readiness.reason ?? readiness.nextStep },
        { label: 'Assignments', value: String(readiness.totalAssignments), detail: `${readiness.openAssignments} open` },
        { label: 'Backups', value: String(readiness.missingBackups), detail: `${readiness.missingHandoverSummaries} missing handover` },
        { label: 'Contracts', value: String(readiness.missingDependencyContracts), detail: 'Missing dependency contracts' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/staffing`, label: 'Staffing JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/team-domain`, label: 'Open team domain' },
        { href: `/projects/${encodeURIComponent(projectId)}/readiness`, label: 'Open readiness' },
      ]}
      jumpLinks={[
        { href: '#assignments', label: 'Assignments' },
        { href: '#readiness', label: 'Readiness' },
      ]}
      chips={['staffing', 'handover', 'dependencies', 'execution gate']}
      note="Staffing should be green before a project is allowed to enter the execution loop."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="assignments" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Assignments</div>
          <div className="mt-2 text-lg font-semibold">{assignments.length} assignment(s)</div>
          <div className="mt-4 space-y-2">
            {assignments.slice(0, 8).map((assignment) => (
              <article key={assignment.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm font-medium">{assignment.roleName}</div>
                  <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                    {assignment.status}
                  </span>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">{assignment.assigneeId}</div>
                <div className="mt-2 text-xs text-muted-foreground">
                  {assignment.capacityPercent}% capacity · {assignment.backupAssigneeId ?? 'no backup'}
                </div>
              </article>
            ))}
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
    </ConsolePageShell>
  )
}
