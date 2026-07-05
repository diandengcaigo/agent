import { ConsolePageShell } from '@/components/console-page-shell'
import { listProjectApprovals } from '@/server/paac-approval-service'
import { getProject } from '@/server/project-service'

type ProjectPageParams = {
  id: string
}

const STATUS_ORDER = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'] as const

export default async function ProjectApprovalsPage({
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
        title={`Approvals not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Approvals', value: '0', detail: 'No project context available.' },
          { label: 'Pending', value: '0', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['approval center', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const approvals = await listProjectApprovals(projectId)
  const openApprovals = approvals.filter((approval) => approval.status === 'PENDING')
  const counts = Object.fromEntries(STATUS_ORDER.map((status) => [status, approvals.filter((approval) => approval.status === status).length]))

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} approvals`}
      description="Pending and resolved approvals for the current project."
      metrics={[
        { label: 'Total', value: String(approvals.length), detail: 'Approval count' },
        { label: 'Pending', value: String(openApprovals.length), detail: 'Awaiting decision' },
        { label: 'Approved', value: String(counts.APPROVED), detail: 'Granted approvals' },
        { label: 'Rejected', value: String(counts.REJECTED), detail: 'Declined approvals' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/approvals`, label: 'Approvals JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/release-run`, label: 'Open release run' },
        { href: `/projects/${encodeURIComponent(projectId)}/delivery-dossier`, label: 'Open delivery dossier' },
        { href: `/projects/${encodeURIComponent(projectId)}/quality-gate`, label: 'Open quality gate' },
        { href: `/projects/${encodeURIComponent(projectId)}/staging-evidence-loop`, label: 'Open staging evidence' },
        { href: `/projects/${encodeURIComponent(projectId)}/tasks`, label: 'Open tasks board' },
      ]}
      jumpLinks={STATUS_ORDER.map((status) => ({ href: `#${status.toLowerCase()}`, label: status }))}
      chips={['approval center', 'human control', 'risk level']}
      note="This page mirrors the approval surface exposed by the API layer and makes the human control loop visible per project."
    >
      <div className="grid gap-4 xl:grid-cols-4">
        {STATUS_ORDER.map((status) => {
          const laneApprovals = approvals.filter((approval) => approval.status === status)
          return (
            <section key={status} id={status.toLowerCase()} className="rounded-[18px] border border-border/60 bg-background/70 p-4">
              <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{status}</div>
              <div className="mt-1 text-lg font-semibold">{laneApprovals.length}</div>
              <div className="mt-4 space-y-3">
                {laneApprovals.length > 0 ? (
                  laneApprovals.map((approval) => (
                    <article key={approval.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="text-sm font-medium">{approval.id}</div>
                        <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                          {approval.riskLevel}
                        </span>
                      </div>
                      <div className="mt-2 text-xs text-muted-foreground">
                        Task: {approval.taskId ?? 'none'}
                      </div>
                      <div className="mt-2 text-xs text-muted-foreground">
                        Decision: {approval.resolvedBy ?? 'pending'}
                      </div>
                    </article>
                  ))
                ) : (
                  <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                    No approvals in this lane.
                  </div>
                )}
              </div>
            </section>
          )
        })}
      </div>
    </ConsolePageShell>
  )
}
