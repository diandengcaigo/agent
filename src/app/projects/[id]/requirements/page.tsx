import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getAuthoritySummary } from '@/server/authority-service'
import { getEvidenceAcquisitionPlan } from '@/server/evidence-planner-service'
import { getLeadershipSummary } from '@/server/leadership-service'
import { getProject } from '@/server/project-service'
import { getProjectReadiness } from '@/server/readiness-service'
import { getTeamCharterReadiness } from '@/server/team-charter-service'
import { getTeamDomainSummary } from '@/server/team-domain-service'
import { getWorkIntakeReadiness } from '@/server/work-intake-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectRequirementsPage({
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
        title={`Requirements not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Readiness', value: 'Missing', detail: 'No project context available.' },
          { label: 'Intake', value: 'Missing', detail: 'No project context available.' },
          { label: 'Team domain', value: 'Missing', detail: 'No project context available.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['requirements', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const [
    readiness,
    teamCharter,
    workIntake,
    teamDomain,
    leadership,
    authority,
    evidencePlan,
  ] = await Promise.all([
    getProjectReadiness(projectId).catch(() => null),
    getTeamCharterReadiness(projectId).catch(() => null),
    getWorkIntakeReadiness(projectId).catch(() => null),
    getTeamDomainSummary(projectId).catch(() => null),
    getLeadershipSummary(projectId).catch(() => null),
    getAuthoritySummary(projectId).catch(() => null),
    getEvidenceAcquisitionPlan(projectId).catch(() => null),
  ])

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} requirements`}
      description="Project requirements, readiness gates, and evidence planning."
      metrics={[
        { label: 'Readiness', value: readiness?.status ?? 'unknown', detail: readiness?.reason ?? 'Project readiness snapshot' },
        { label: 'Team charter', value: teamCharter?.readiness.status ?? 'unknown', detail: teamCharter?.readiness.reason ?? 'Team charter readiness snapshot' },
        { label: 'Intake', value: workIntake?.status ?? 'unknown', detail: workIntake?.reason ?? 'Work intake readiness snapshot' },
        {
          label: 'Evidence plan',
          value: String(evidencePlan?.summary.totalActions ?? 0),
          detail: evidencePlan?.summary.focusAreas.length
            ? evidencePlan.summary.focusAreas.join(', ')
            : 'Evidence acquisition plan',
        },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/projects/${encodeURIComponent(projectId)}/audit`, label: 'Open audit timeline' },
        { href: `/projects/${encodeURIComponent(projectId)}/epistemic`, label: 'Open epistemic ledger' },
        { href: `/projects/${encodeURIComponent(projectId)}/decision-ledger`, label: 'Open decision ledger' },
        { href: `/projects/${encodeURIComponent(projectId)}/task-results`, label: 'Open task result reports' },
        { href: `/projects/${encodeURIComponent(projectId)}/workspace`, label: 'Open workspace' },
        { href: `/projects/${encodeURIComponent(projectId)}/worker-console`, label: 'Open worker console' },
        { href: `/projects/${encodeURIComponent(projectId)}/quality-gate`, label: 'Open quality gate' },
        { href: `/projects/${encodeURIComponent(projectId)}/team-domain`, label: 'Open team domain' },
        { href: `/projects/${encodeURIComponent(projectId)}/work-intake`, label: 'Open work intake' },
        { href: `/projects/${encodeURIComponent(projectId)}/readiness`, label: 'Open readiness' },
        { href: `/projects/${encodeURIComponent(projectId)}/scorecard`, label: 'Open scorecard' },
        { href: `/projects/${encodeURIComponent(projectId)}/qualification-service`, label: 'Open qualification' },
        { href: `/projects/${encodeURIComponent(projectId)}/enterprise-acceptance`, label: 'Open enterprise acceptance' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/requirements`, label: 'Requirements JSON' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/readiness`, label: 'Readiness JSON' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/team-domain`, label: 'Team domain JSON' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/leadership`, label: 'Leadership JSON' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/authority`, label: 'Authority JSON' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/evidence-planner`, label: 'Evidence planner JSON' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/team-charter`, label: 'Team charter JSON' },
      ]}
      jumpLinks={[
        { href: '#gates', label: 'Gates' },
        { href: '#boundary', label: 'Boundary' },
        { href: '#epistemic', label: 'Epistemic' },
        { href: '#decision-ledger', label: 'Decision ledger' },
        { href: '#task-results', label: 'Task results' },
        { href: '#workspace', label: 'Workspace' },
        { href: '#worker-console', label: 'Worker console' },
        { href: '#quality-gate', label: 'Quality gate' },
        { href: '#team-domain', label: 'Team domain' },
        { href: '#evidence-plan', label: 'Evidence plan' },
      ]}
      chips={['requirements', 'readiness', 'charter', 'intake', 'evidence']}
      note="This page is the pre-execution gate: it makes the requirements, evidence, and launch blockers visible before work starts."
    >
      <div id="gates" className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Readiness gates</div>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            {readiness?.blockers?.length ? (
              readiness.blockers.map((blocker) => (
                <li key={blocker} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
                  {blocker}
                </li>
              ))
            ) : (
              <li className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
                No readiness blockers.
              </li>
            )}
          </ul>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">{readiness?.nextStep ?? 'Readiness snapshot unavailable'}</p>
        </section>

        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Work intake</div>
          <dl className="mt-3 grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <dt>Total items</dt>
              <dd className="text-right text-foreground">{workIntake?.totalItems ?? 0}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Open items</dt>
              <dd className="text-right text-foreground">{workIntake?.openItems ?? 0}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Highest priority</dt>
              <dd className="text-right text-foreground">{workIntake?.highestPriority ?? 'None'}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">{workIntake?.nextStep ?? 'Work intake snapshot unavailable'}</p>
        </section>
      </div>

      <section id="boundary" className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Execution boundary</div>
        <div className="mt-2 text-lg font-semibold">Move from requirements into the operating surfaces</div>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          The plan expects requirements to hand off into team domain, intake, readiness, and quality gate views before execution starts.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/team-domain`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Team domain
          </Link>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/work-intake`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Work intake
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

      <div id="epistemic" className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Epistemic intent</div>
          <div className="mt-2 text-lg font-semibold">Turn uncertainty into explicit project objects</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            The epistemic ledger lets you capture assumptions and unknowns before they silently drive scope, staffing, or release choices.
          </p>
        </section>
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Entry point</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Open the project epistemic ledger to record assumptions, calibrate them with evidence, and feed the evidence planner.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/epistemic`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open epistemic ledger
            </Link>
          </div>
        </section>
      </div>

      <div id="decision-ledger" className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Decision gate</div>
          <div className="mt-2 text-lg font-semibold">Quality gate decisions and rollback plans</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            The decision ledger captures release, staffing, and escalation choices with evidence so the project can be audited later.
          </p>
        </section>
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Entry point</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Open the decision ledger to record or update the quality gate decision set before execution.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/decision-ledger`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open decision ledger
            </Link>
          </div>
        </section>
      </div>

      <div id="task-results" className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Task results</div>
          <div className="mt-2 text-lg font-semibold">Final acceptance evidence</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Use the task result report page to inspect `report_task_result`, acceptance criteria, and verification evidence for
            a task before marking the project complete.
          </p>
        </section>
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Entry point</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Open the task result reports page to evaluate final semantic task output against the current contract.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/task-results`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open task result reports
            </Link>
          </div>
        </section>
      </div>

      <div id="workspace" className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Workspace</div>
          <div className="mt-2 text-lg font-semibold">Project binding and execution boundary</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            The workspace page keeps the local workspace binding visible before execution starts, so task work stays attached to
            the right project.
          </p>
        </section>
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Entry point</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Open the project workspace page to bind or review the current local workspace boundary.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/workspace`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open workspace
            </Link>
          </div>
        </section>
      </div>

      <div id="worker-console" className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Worker console</div>
          <div className="mt-2 text-lg font-semibold">Route a worker onto ready project work</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            The worker console page ties the worker registry, router, and workspace boundary together for the current project.
          </p>
        </section>
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Entry point</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Open the project worker console to inspect routing state and claim a ready task.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/worker-console`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open worker console
            </Link>
          </div>
        </section>
      </div>

      <div id="quality-gate" className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Quality gate</div>
          <div className="mt-2 text-lg font-semibold">Acceptance and verification evidence</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            The quality gate page aggregates enterprise acceptance, standard suite, and task-result verification evidence.
          </p>
        </section>
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Entry point</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Open the project quality gate to inspect acceptance and verification before completion.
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
      </div>

      <div id="team-domain" className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Team domain</div>
          <div className="mt-2 text-lg font-semibold">{teamDomain?.status ?? 'unknown'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{teamDomain?.nextStep ?? 'Team domain snapshot unavailable'}</p>
        </section>
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Leadership</div>
          <div className="mt-2 text-lg font-semibold">{leadership?.status ?? 'unknown'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{leadership?.nextStep ?? 'Leadership snapshot unavailable'}</p>
        </section>
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Authority</div>
          <div className="mt-2 text-lg font-semibold">{authority?.status ?? 'unknown'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{authority?.reason ?? 'Authority snapshot unavailable'}</p>
        </section>
      </div>

      <div id="evidence-plan" className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.75fr)]">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Evidence acquisition</div>
          <div className="mt-2 text-lg font-semibold">{evidencePlan?.summary.plannerState ?? 'unknown'}</div>
          <div className="mt-4 space-y-3">
            {evidencePlan?.actions.length ? (
              evidencePlan.actions.slice(0, 6).map((action) => (
                <article key={action.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium">{action.title}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{action.kind} · {action.subjectType}:{action.subjectKey}</div>
                    </div>
                    <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                      {action.priority}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">{action.reason}</p>
                </article>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                No evidence actions queued.
              </div>
            )}
          </div>
        </section>

        <aside className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Entry points</div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={`/projects/${encodeURIComponent(projectId)}/tasks`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Tasks
            </Link>
            <Link href={`/projects/${encodeURIComponent(projectId)}/approvals`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Approvals
            </Link>
            <Link href={`/projects/${encodeURIComponent(projectId)}/recovery`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Recovery
            </Link>
          </div>
        </aside>
      </div>
    </ConsolePageShell>
  )
}
