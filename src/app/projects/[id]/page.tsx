import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProjectScorecard } from '@/server/project-scorecard-service'
import { getProject } from '@/server/project-service'
import { getProjectReadiness } from '@/server/readiness-service'
import { reconcileWorldState } from '@/server/world-state-service'
import { getWorkflowOwnershipGraph } from '@/server/workflow-ownership-service'
import { listProjectApprovals } from '@/server/paac-approval-service'
import { listProjectTasks } from '@/server/paac-task-service'
import { listProjectEvents } from '@/server/paac-event-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectDashboardPage({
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
        title={`Project not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
          { label: 'Tasks', value: '0', detail: 'No project context available.' },
          { label: 'Approvals', value: '0', detail: 'No project context available.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['project dashboard', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const [scorecard, readiness, worldState, ownership, tasks, approvals, events] = await Promise.all([
    getProjectScorecard(projectId),
    getProjectReadiness(projectId).catch(() => null),
    reconcileWorldState(projectId).catch(() => null),
    getWorkflowOwnershipGraph(projectId).catch(() => null),
    listProjectTasks(projectId).catch(() => []),
    listProjectApprovals(projectId).catch(() => []),
    listProjectEvents(projectId).catch(() => []),
  ])

  const recentEvents = events.slice(-5).reverse()

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={scorecard.projectName}
      description={scorecard.projectGoal}
      metrics={[
        { label: 'Scorecard', value: scorecard.summary.status, detail: scorecard.summary.nextStep },
        { label: 'Tasks', value: `${scorecard.performance.completed}/${scorecard.performance.total}`, detail: `${scorecard.performance.completionRate}% complete` },
        { label: 'Readiness', value: readiness?.status ?? scorecard.health.overall, detail: readiness?.reason ?? scorecard.health.blockers[0] ?? 'Project readiness summary available' },
        { label: 'World state', value: worldState?.summary.reconciliationState ?? 'unknown', detail: worldState?.summary.driftedSubjects.join(', ') || 'No drifted subjects' },
      ]}
      actions={[
        { href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' },
        { href: `/projects/${encodeURIComponent(projectId)}/tasks`, label: 'Open tasks board' },
        { href: `/projects/${encodeURIComponent(projectId)}/approvals`, label: 'Open approvals center' },
        { href: `/projects/${encodeURIComponent(projectId)}/requirements`, label: 'Open requirements' },
        { href: `/projects/${encodeURIComponent(projectId)}/epistemic`, label: 'Open epistemic ledger' },
        { href: `/projects/${encodeURIComponent(projectId)}/decision-ledger`, label: 'Open decision ledger' },
        { href: `/projects/${encodeURIComponent(projectId)}/task-results`, label: 'Open task result reports' },
        { href: `/projects/${encodeURIComponent(projectId)}/run-review`, label: 'Open run review' },
        { href: `/projects/${encodeURIComponent(projectId)}/diff-review`, label: 'Open diff review' },
        { href: `/projects/${encodeURIComponent(projectId)}/artifacts`, label: 'Open artifacts' },
        { href: `/projects/${encodeURIComponent(projectId)}/workspace`, label: 'Open workspace' },
        { href: `/projects/${encodeURIComponent(projectId)}/workspaces`, label: 'Open workspaces' },
        { href: `/projects/${encodeURIComponent(projectId)}/worktrees`, label: 'Open worktrees' },
        { href: `/projects/${encodeURIComponent(projectId)}/worker-console`, label: 'Open worker console' },
        { href: `/projects/${encodeURIComponent(projectId)}/quality-gate`, label: 'Open quality gate' },
        { href: `/projects/${encodeURIComponent(projectId)}/release-run`, label: 'Open release run' },
        { href: `/projects/${encodeURIComponent(projectId)}/delivery-dossier`, label: 'Open delivery dossier' },
        { href: `/projects/${encodeURIComponent(projectId)}/service-catalog`, label: 'Open service catalog' },
        { href: `/projects/${encodeURIComponent(projectId)}/staging-evidence-loop`, label: 'Open staging evidence' },
        { href: `/projects/${encodeURIComponent(projectId)}/goal-ledger`, label: 'Open goal ledger' },
        { href: `/projects/${encodeURIComponent(projectId)}/qualification-service`, label: 'Open qualification' },
        { href: `/projects/${encodeURIComponent(projectId)}/enterprise-acceptance`, label: 'Open enterprise acceptance' },
        { href: `/projects/${encodeURIComponent(projectId)}/context-broker`, label: 'Open context broker' },
        { href: `/projects/${encodeURIComponent(projectId)}/staffing`, label: 'Open staffing' },
        { href: `/projects/${encodeURIComponent(projectId)}/world-state`, label: 'Open world state' },
        { href: `/projects/${encodeURIComponent(projectId)}/workflow-ownership`, label: 'Open workflow ownership' },
        { href: `/projects/${encodeURIComponent(projectId)}/memory-governance`, label: 'Open memory governance' },
        { href: `/projects/${encodeURIComponent(projectId)}/transitions`, label: 'Open transitions' },
        { href: `/projects/${encodeURIComponent(projectId)}/audit`, label: 'Open audit timeline' },
        { href: `/projects/${encodeURIComponent(projectId)}/recovery`, label: 'Open recovery center' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/scorecard`, label: 'Scorecard JSON' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/tasks`, label: 'Tasks JSON' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/approvals`, label: 'Approvals JSON' },
      ]}
      jumpLinks={[
        { href: `/projects/${encodeURIComponent(projectId)}#tasks`, label: 'Tasks' },
        { href: `/projects/${encodeURIComponent(projectId)}#approvals`, label: 'Approvals' },
        { href: `/projects/${encodeURIComponent(projectId)}#epistemic`, label: 'Epistemic' },
        { href: `/projects/${encodeURIComponent(projectId)}#decision-ledger`, label: 'Decision ledger' },
        { href: `/projects/${encodeURIComponent(projectId)}#task-results`, label: 'Task results' },
        { href: `/projects/${encodeURIComponent(projectId)}#run-review`, label: 'Run review' },
        { href: `/projects/${encodeURIComponent(projectId)}#diff-review`, label: 'Diff review' },
        { href: `/projects/${encodeURIComponent(projectId)}#workspace`, label: 'Workspace' },
        { href: `/projects/${encodeURIComponent(projectId)}#worktrees`, label: 'Worktrees' },
        { href: `/projects/${encodeURIComponent(projectId)}#worker-console`, label: 'Worker console' },
        { href: `/projects/${encodeURIComponent(projectId)}#quality-gate`, label: 'Quality gate' },
        { href: `/projects/${encodeURIComponent(projectId)}#release-run`, label: 'Release run' },
        { href: `/projects/${encodeURIComponent(projectId)}#delivery-dossier`, label: 'Delivery dossier' },
        { href: `/projects/${encodeURIComponent(projectId)}#service-catalog`, label: 'Service catalog' },
        { href: `/projects/${encodeURIComponent(projectId)}#staging-evidence-loop`, label: 'Staging evidence' },
        { href: `/projects/${encodeURIComponent(projectId)}#governance-surfaces`, label: 'Governance surfaces' },
        { href: `/projects/${encodeURIComponent(projectId)}#events`, label: 'Events' },
        { href: `/projects/${encodeURIComponent(projectId)}#ownership`, label: 'Ownership' },
      ]}
      chips={['project dashboard', 'scorecard', 'readiness', 'audit']}
      note="This page is the project-level P0 control surface: it pulls together the already-implemented services that decide whether a project is ready to run."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Health</div>
          <div className="mt-2 text-lg font-semibold">{scorecard.health.overall}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{scorecard.summary.nextStep}</p>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            {scorecard.health.blockers.length > 0 ? (
              scorecard.health.blockers.map((blocker) => (
                <li key={blocker} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
                  {blocker}
                </li>
              ))
            ) : (
              <li className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">No current blockers.</li>
            )}
          </ul>
        </section>

        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Finance</div>
          <dl className="mt-3 grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <dt>Spent tokens</dt>
              <dd className="text-right text-foreground">{scorecard.finance.spentTokens}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Remaining tokens</dt>
              <dd className="text-right text-foreground">{scorecard.finance.remainingBudgetTokens ?? 'Unlimited'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Spent cost</dt>
              <dd className="text-right text-foreground">{scorecard.finance.spentCostMicros}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Stop loss</dt>
              <dd className="text-right text-foreground">{scorecard.finance.stopLossTriggered ? 'Triggered' : 'Clear'}</dd>
            </div>
          </dl>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section id="tasks" className="rounded-[18px] border border-border/60 bg-background/70 p-4 lg:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Tasks</div>
              <h2 className="mt-1 text-lg font-semibold">Task board summary</h2>
            </div>
            <Link
              href={`/api/projects/${encodeURIComponent(projectId)}/tasks`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open tasks JSON
            </Link>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {tasks.slice(0, 6).map((task) => (
              <article key={task.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm font-medium">{task.title}</div>
                  <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                    {task.status}
                  </span>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">{task.kind}</div>
                <div className="mt-2 text-xs text-muted-foreground">{task.assigneeAgentId ?? 'Unassigned'}</div>
              </article>
            ))}
            {tasks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                No tasks yet.
              </div>
            ) : null}
          </div>
        </section>

        <section id="ownership" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Ownership</div>
          <div className="mt-2 text-lg font-semibold">{ownership?.summary.electionState ?? 'unknown'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {ownership?.summary.riskScopes.join(', ') || 'No risk scopes reported.'}
          </p>
          <div className="mt-4 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Workflow ownership</div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Link
              href={`/api/projects/${encodeURIComponent(projectId)}/workflow-ownership`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open ownership JSON
            </Link>
          </div>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section id="approvals" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Approvals</div>
              <h2 className="mt-1 text-lg font-semibold">Pending and resolved approvals</h2>
            </div>
            <Link
              href={`/api/projects/${encodeURIComponent(projectId)}/approvals`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open approvals JSON
            </Link>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {approvals.slice(0, 4).map((approval) => (
              <article key={approval.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm font-medium">{approval.id}</div>
                  <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                    {approval.status}
                  </span>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">{approval.riskLevel}</div>
              </article>
            ))}
            {approvals.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                No approvals yet.
              </div>
            ) : null}
          </div>
        </section>

        <section id="events" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Audit timeline</div>
          <div className="mt-2 text-lg font-semibold">Latest project events</div>
          <div className="mt-4 space-y-2">
            {recentEvents.length > 0 ? (
              recentEvents.map((event) => (
                <div key={event.id} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2 text-sm">
                  <div className="font-medium">{event.type}</div>
                  <div className="text-xs text-muted-foreground">{new Date(event.createdAt).toLocaleString()}</div>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                No project events yet.
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Readiness</div>
          <div className="mt-2 text-lg font-semibold">{readiness?.status ?? 'Unknown'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{readiness?.reason ?? 'Readiness details are available from the API.'}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/api/projects/${encodeURIComponent(projectId)}/readiness`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Open readiness JSON
            </Link>
            <Link href={`/api/projects/${encodeURIComponent(projectId)}/goal-ledger`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Open goal ledger
            </Link>
            <Link href={`/api/projects/${encodeURIComponent(projectId)}/world-state`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Open world state
            </Link>
          </div>
        </section>

        <section id="governance-surfaces" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Governance surfaces</div>
          <div className="mt-2 text-lg font-semibold">Project control pages</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            The pages below expose the project intent, readiness, and execution boundaries in one place.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/projects/${encodeURIComponent(projectId)}/goal-ledger`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Goal ledger
            </Link>
            <Link href={`/projects/${encodeURIComponent(projectId)}/qualification-service`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Qualification
            </Link>
            <Link href={`/projects/${encodeURIComponent(projectId)}/enterprise-acceptance`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Enterprise acceptance
            </Link>
            <Link href={`/projects/${encodeURIComponent(projectId)}/context-broker`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Context broker
            </Link>
            <Link href={`/projects/${encodeURIComponent(projectId)}/staffing`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Staffing
            </Link>
            <Link href={`/projects/${encodeURIComponent(projectId)}/world-state`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              World state
            </Link>
            <Link href={`/projects/${encodeURIComponent(projectId)}/workflow-ownership`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Workflow ownership
            </Link>
            <Link href={`/projects/${encodeURIComponent(projectId)}/memory-governance`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Memory governance
            </Link>
            <Link href={`/projects/${encodeURIComponent(projectId)}/transitions`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Transitions
            </Link>
          </div>
        </section>

        <section id="epistemic" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Epistemic ledger</div>
          <div className="mt-2 text-lg font-semibold">Assumptions and unknowns</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Use the epistemic ledger to capture facts, assumptions, and unknowns before they become hidden planning risk.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/epistemic`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open epistemic ledger
            </Link>
            <Link
              href={`/api/projects/${encodeURIComponent(projectId)}/epistemic-ledger`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Epistemic JSON
            </Link>
          </div>
        </section>

        <section id="decision-ledger" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Decision ledger</div>
          <div className="mt-2 text-lg font-semibold">Quality gate decisions</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Record scope, release, staffing, and escalation decisions with evidence and rollback plans.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/decision-ledger`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open decision ledger
            </Link>
            <Link
              href={`/api/projects/${encodeURIComponent(projectId)}/decision-ledger`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Decision JSON
            </Link>
          </div>
        </section>

        <section id="task-results" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Task result reports</div>
          <div className="mt-2 text-lg font-semibold">Final acceptance evidence</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Review the final `report_task_result` payload, acceptance criteria, and verification evidence before the task is
            treated as done.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/task-results`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open task result reports
            </Link>
            <Link
              href={`/api/projects/${encodeURIComponent(projectId)}/tasks`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Tasks JSON
            </Link>
          </div>
        </section>

        <section id="run-review" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Run review</div>
          <div className="mt-2 text-lg font-semibold">Latest execution review</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Inspect the newest run review summary, changed files, commands, and evidence before treating the project as
            fully validated.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/run-review`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open run review
            </Link>
            <Link
              href={`/api/projects/${encodeURIComponent(projectId)}/run-review`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Run review JSON
            </Link>
          </div>
        </section>

        <section id="diff-review" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Diff review</div>
          <div className="mt-2 text-lg font-semibold">Git diff and patch review</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Review the latest stored diff artifact for this project before accepting a code change or closing the loop.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/diff-review`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open diff review
            </Link>
            <Link
              href={`/api/projects/${encodeURIComponent(projectId)}/diff-review`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Diff review JSON
            </Link>
          </div>
        </section>

        <section id="workspace" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Workspace</div>
          <div className="mt-2 text-lg font-semibold">Project binding and recovery boundary</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Review the workspace binding that keeps local execution attached to this project and its primary conversation.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/workspace`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open workspace
            </Link>
            <Link
              href={`/paac/workspaces?projectId=${encodeURIComponent(projectId)}`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              PAAC workspace manager
            </Link>
          </div>
        </section>

        <section id="worktrees" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Worktrees</div>
          <div className="mt-2 text-lg font-semibold">Git-backed isolated execution</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Inspect the current git worktree lifecycle so each task branch stays isolated from the project workspace root.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/worktrees`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open worktrees
            </Link>
            <Link
              href={`/api/projects/${encodeURIComponent(projectId)}/worktrees`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Worktree JSON
            </Link>
          </div>
        </section>

        <section id="worker-console" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Worker console</div>
          <div className="mt-2 text-lg font-semibold">Routing and claim control</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Use the worker console to route a registered worker onto a ready task and inspect the workspace boundary at the same
            time.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/worker-console`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open worker console
            </Link>
            <Link
              href={`/paac/workers`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              PAAC workers
            </Link>
          </div>
        </section>

        <section id="quality-gate" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Quality gate</div>
          <div className="mt-2 text-lg font-semibold">Acceptance and verification</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Review enterprise acceptance, standard suite coverage, and runnable verification evidence before completion.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/quality-gate`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open quality gate
            </Link>
          </div>
        </section>

        <section id="release-run" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Release run</div>
          <div className="mt-2 text-lg font-semibold">Enterprise release gate</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Run the final enterprise acceptance and delivery dossier checks before promotion.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/release-run`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open release run
            </Link>
            <Link
              href={`/api/projects/${encodeURIComponent(projectId)}/release-run`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Release run JSON
            </Link>
          </div>
        </section>

        <section id="delivery-dossier" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Delivery dossier</div>
          <div className="mt-2 text-lg font-semibold">Release evidence bundle</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Review the support pack, runbooks, and runtime evidence that back the release gate.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/delivery-dossier`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open delivery dossier
            </Link>
            <Link
              href={`/api/projects/${encodeURIComponent(projectId)}/delivery-dossier`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Delivery dossier JSON
            </Link>
          </div>
        </section>

        <section id="service-catalog" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Service catalog</div>
          <div className="mt-2 text-lg font-semibold">Contract map</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Review the cross-team service contracts and bindings that shape release readiness.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/service-catalog`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open service catalog
            </Link>
            <Link
              href={`/api/projects/${encodeURIComponent(projectId)}/service-catalog`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Service catalog JSON
            </Link>
          </div>
        </section>

        <section id="staging-evidence-loop" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Staging evidence</div>
          <div className="mt-2 text-lg font-semibold">Staging readiness loop</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Run qualification and provider smoke against the current project before trying to promote a release.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/staging-evidence-loop`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open staging evidence
            </Link>
            <Link
              href={`/api/projects/${encodeURIComponent(projectId)}/staging-evidence-loop`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Staging evidence JSON
            </Link>
          </div>
        </section>

        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Workspace and execution</div>
          <div className="mt-2 text-lg font-semibold">{project.workspaceId ?? 'No workspace binding yet'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Use the workspace, task claim, and ownership routes to move this project into an executable work loop.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/api/projects/${encodeURIComponent(projectId)}/workflow-ownership`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Ownership JSON
            </Link>
            <Link href={`/api/projects/${encodeURIComponent(projectId)}/tasks`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Tasks JSON
            </Link>
            <Link href={`/api/projects/${encodeURIComponent(projectId)}/events`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Events JSON
            </Link>
          </div>
        </section>
      </div>
    </ConsolePageShell>
  )
}
