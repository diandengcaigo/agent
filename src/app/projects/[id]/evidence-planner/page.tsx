import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getEvidenceAcquisitionPlan } from '@/server/evidence-planner-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectEvidencePlannerPage({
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
        title={`Evidence planner not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Planner', value: 'Missing', detail: 'No project context available.' },
          { label: 'Actions', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['evidence planner', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const plan = await getEvidenceAcquisitionPlan(projectId)

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} evidence planner`}
      description="Review the evidence acquisition plan that should close project unknowns before execution."
      metrics={[
        { label: 'Actions', value: String(plan.summary.totalActions), detail: `${plan.summary.highPriority} high priority` },
        { label: 'Planner state', value: plan.summary.plannerState, detail: plan.summary.focusAreas[0] ?? 'No focus areas' },
        { label: 'Information gain', value: String(plan.summary.expectedInformationGain), detail: 'Average expected gain' },
        { label: 'Project', value: plan.project.name, detail: plan.project.goal },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/evidence-planner`, label: 'Evidence planner JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/readiness`, label: 'Open readiness' },
        { href: `/projects/${encodeURIComponent(projectId)}/world-state`, label: 'Open world state' },
      ]}
      jumpLinks={[
        { href: '#summary', label: 'Summary' },
        { href: '#actions', label: 'Actions' },
      ]}
      chips={['evidence planner', 'unknowns', 'world state', 'goal drift']}
      note="The planner turns open assumptions and drift into actionable evidence work instead of letting them stay hidden."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="summary" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Summary</div>
          <div className="mt-2 text-lg font-semibold">{plan.summary.plannerState}</div>
          <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <dt>High priority</dt>
              <dd className="text-right text-foreground">{plan.summary.highPriority}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Medium priority</dt>
              <dd className="text-right text-foreground">{plan.summary.mediumPriority}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Low priority</dt>
              <dd className="text-right text-foreground">{plan.summary.lowPriority}</dd>
            </div>
          </dl>
        </section>

        <section id="actions" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Actions</div>
          <div className="mt-2 text-lg font-semibold">{plan.actions.length} action(s)</div>
          <div className="mt-4 space-y-2">
            {plan.actions.slice(0, 8).map((action) => (
              <article key={action.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm font-medium">{action.title}</div>
                  <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                    {action.priority}
                  </span>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  {action.subjectType}:{action.subjectKey}
                </div>
                <div className="mt-2 text-xs text-muted-foreground">{action.reason}</div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </ConsolePageShell>
  )
}
