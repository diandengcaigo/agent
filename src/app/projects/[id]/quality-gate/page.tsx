import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getAgentEvalGateSummary } from '@/server/agent-eval-gate'
import { getProject } from '@/server/project-service'
import { getProjectReadiness } from '@/server/readiness-service'
import { getPaacStandardAcceptanceSuiteSummary } from '@/server/paac-standard-acceptance-suite'
import { runPaacEnterpriseAcceptance } from '@/server/paac-enterprise-acceptance'

type ProjectPageParams = {
  id: string
}

export default async function ProjectQualityGatePage({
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
        title={`Quality gate not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Readiness', value: 'Missing', detail: 'No project context available.' },
          { label: 'Enterprise', value: 'Missing', detail: 'No project context available.' },
          { label: 'Acceptance', value: 'Missing', detail: 'No project context available.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['quality-gate', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const [readiness, enterpriseAcceptance, standardAcceptance, agentEval] = await Promise.all([
    getProjectReadiness(projectId).catch(() => null),
    runPaacEnterpriseAcceptance({
      projectId,
      releaseId: `quality-gate:${projectId}`,
      deploymentProfile: 'enterprise',
    }).catch(() => null),
    getPaacStandardAcceptanceSuiteSummary().catch(() => null),
    Promise.resolve(getAgentEvalGateSummary()),
  ])

  const enterprisePassed = enterpriseAcceptance?.passed ?? false
  const acceptancePassed = standardAcceptance?.checks.every((check) => check.status === 'pass') ?? false
  const agentEvalPassed = agentEval.failedCases === 0

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} quality gate`}
      description="Project-level acceptance evidence, release gate summaries, and report_task_result verification signals."
      metrics={[
        { label: 'Readiness', value: readiness?.status ?? 'unknown', detail: readiness?.reason ?? 'Project readiness snapshot' },
        { label: 'Enterprise', value: enterprisePassed ? 'PASS' : 'BLOCKED', detail: enterpriseAcceptance?.summary ?? 'Enterprise acceptance run' },
        { label: 'Suite', value: acceptancePassed ? 'PASS' : 'BLOCKED', detail: standardAcceptance ? `${standardAcceptance.scenarioCount} scenarios` : 'Standard suite summary' },
        { label: 'Agent eval', value: agentEvalPassed ? 'PASS' : 'WARN', detail: `${agentEval.passedCases}/${agentEval.totalCases} checks passed` },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/projects/${encodeURIComponent(projectId)}/requirements`, label: 'Open requirements' },
        { href: `/projects/${encodeURIComponent(projectId)}/team-domain`, label: 'Open team domain' },
        { href: `/projects/${encodeURIComponent(projectId)}/work-intake`, label: 'Open work intake' },
        { href: `/projects/${encodeURIComponent(projectId)}/decision-ledger`, label: 'Open decision ledger' },
        { href: `/projects/${encodeURIComponent(projectId)}/epistemic`, label: 'Open epistemic ledger' },
        { href: `/projects/${encodeURIComponent(projectId)}/task-results`, label: 'Open task result reports' },
        { href: `/projects/${encodeURIComponent(projectId)}/workspace`, label: 'Open workspace' },
        { href: `/projects/${encodeURIComponent(projectId)}/qualification-service`, label: 'Open qualification' },
        { href: `/projects/${encodeURIComponent(projectId)}/enterprise-acceptance`, label: 'Open enterprise acceptance' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/enterprise-acceptance?profile=enterprise`, label: 'Enterprise JSON' },
        { href: '/api/paac/standard-acceptance-suite', label: 'Standard suite JSON' },
      ]}
      jumpLinks={[
        { href: '#enterprise-acceptance', label: 'Enterprise' },
        { href: '#standard-suite', label: 'Standard suite' },
        { href: '#agent-eval', label: 'Agent eval' },
        { href: '#task-results', label: 'Task results' },
        { href: '#workspace', label: 'Workspace' },
        { href: '#gate-notes', label: 'Gate notes' },
      ]}
      chips={['quality-gate', 'acceptance', 'verification', 'report_task_result']}
      note="This page is the project-level gate that should stay green before a run is considered truly complete."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="enterprise-acceptance" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Enterprise acceptance</div>
          <div className="mt-2 text-lg font-semibold">{enterprisePassed ? 'PASS' : 'BLOCKED'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {enterpriseAcceptance?.summary ?? 'Enterprise acceptance is available from the API.'}
          </p>
          <div className="mt-4 space-y-3">
            {enterpriseAcceptance?.checks.length ? (
              enterpriseAcceptance.checks.map((check) => (
                <article key={check.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium">{check.title}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{check.domain}</div>
                    </div>
                    <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                      {check.passed ? 'pass' : 'fail'}
                    </span>
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">{check.evidence.join(' · ')}</div>
                  {check.blockers.length > 0 ? (
                    <div className="mt-2 text-xs text-muted-foreground">Blockers: {check.blockers.join(' · ')}</div>
                  ) : null}
                </article>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                Enterprise acceptance checks are not loaded.
              </div>
            )}
          </div>
        </section>

        <section id="standard-suite" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Standard acceptance suite</div>
          <div className="mt-2 text-lg font-semibold">{acceptancePassed ? 'PASS' : 'BLOCKED'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {standardAcceptance
              ? `${standardAcceptance.scenarioCount} scenarios, ${standardAcceptance.multiAgentScenarioCount} multi-agent, ${standardAcceptance.hardGateCount} hard gates`
              : 'Standard acceptance suite summary is available from the API.'}
          </p>
          <div className="mt-4 space-y-3">
            {standardAcceptance?.checks.length ? (
              standardAcceptance.checks.map((check) => (
                <article key={check.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium">{check.title}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{check.target}</div>
                    </div>
                    <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                      {check.status}
                    </span>
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">{check.current}</div>
                  <div className="mt-2 text-xs text-muted-foreground">Evidence: {check.evidence.join(' · ')}</div>
                </article>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                Standard suite checks are not loaded.
              </div>
            )}
          </div>
        </section>
      </div>

      <div id="agent-eval" className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Agent eval gate</div>
          <div className="mt-2 text-lg font-semibold">{agentEvalPassed ? 'PASS' : 'WARN'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Agent evaluation checks that task reports, verification commands, and independent evidence stay aligned.
          </p>
          <div className="mt-4 space-y-3">
            {agentEval.checks.map((check) => (
              <article key={check.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium">{check.title}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{check.target}</div>
                  </div>
                  <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                    {check.status}
                  </span>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">{check.current}</div>
                <div className="mt-2 text-xs text-muted-foreground">Evidence: {check.evidence.join(' · ')}</div>
              </article>
            ))}
          </div>
        </section>

        <aside id="gate-notes" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Gate notes</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            This page connects the project to the runtime acceptance stack, so a run is not considered done until verification
            evidence, acceptance criteria, and release acceptance all agree.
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
              href={`/projects/${encodeURIComponent(projectId)}/decision-ledger`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Decision ledger
            </Link>
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/epistemic`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Epistemic ledger
            </Link>
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/requirements`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Requirements
            </Link>
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/qualification-service`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Qualification
            </Link>
          </div>
        </aside>
      </div>

      <div id="task-results" className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Task result reports</div>
          <div className="mt-2 text-lg font-semibold">Semantic completion evidence</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            The task result page keeps `report_task_result` payloads, acceptance criteria, and verification evidence visible so
            completion decisions stay grounded in runtime output.
          </p>
        </section>
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Entry point</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Open the task result reports page to validate an individual task report against its contract.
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
          <div className="mt-2 text-lg font-semibold">Binding and execution boundary</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Task completion should only be trusted when the project workspace is bound and the final report evidence matches the
            actual workspace state.
          </p>
        </section>
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Entry point</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Open the workspace page to review the binding state before relying on the gate output.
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
    </ConsolePageShell>
  )
}
