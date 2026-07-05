import { ConsolePageShell } from '@/components/console-page-shell'
import { getProjectScorecard } from '@/server/project-scorecard-service'
import { getProject } from '@/server/project-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectScorecardPage({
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
        title={`Scorecard not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Scorecard', value: 'Missing', detail: 'No project context available.' },
          { label: 'Health', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['scorecard', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const scorecard = await getProjectScorecard(projectId)

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} scorecard`}
      description="Review the project's health, performance, finance, and learning summary at a glance."
      metrics={[
        { label: 'Status', value: scorecard.summary.status, detail: scorecard.summary.nextStep },
        { label: 'Tasks', value: `${scorecard.performance.completed}/${scorecard.performance.total}`, detail: `${scorecard.performance.completionRate}% complete` },
        { label: 'Health', value: scorecard.health.overall, detail: scorecard.health.blockers[0] ?? 'No current blockers' },
        {
          label: 'Budget',
          value: scorecard.finance.stopLossTriggered ? 'Stop loss' : 'Clear',
          detail: scorecard.finance.remainingBudgetTokens !== null ? String(scorecard.finance.remainingBudgetTokens) : 'Unlimited',
        },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/scorecard`, label: 'Scorecard JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/readiness`, label: 'Open readiness' },
        { href: `/projects/${encodeURIComponent(projectId)}/work-intake`, label: 'Open work intake' },
      ]}
      jumpLinks={[
        { href: '#health', label: 'Health' },
        { href: '#finance', label: 'Finance' },
        { href: '#learning', label: 'Learning' },
      ]}
      chips={['scorecard', 'health', 'finance', 'learning']}
      note="The scorecard page is the roll-up view that makes it obvious whether the project is actually healthy enough to continue."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="health" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Health</div>
          <div className="mt-2 text-lg font-semibold">{scorecard.health.overall}</div>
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

        <section id="finance" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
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
          </dl>
        </section>
      </div>

      <section id="learning" className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Learning</div>
        <div className="mt-2 text-lg font-semibold">
          {scorecard.learning.memories} memories · {scorecard.learning.retros} retros
        </div>
        <div className="mt-4 space-y-2">
          {scorecard.learning.recentLessons.length > 0 ? (
            scorecard.learning.recentLessons.map((lesson, index) => (
              <div key={`${lesson}:${index}`} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2 text-sm text-muted-foreground">
                {lesson}
              </div>
            ))
          ) : (
            <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
              No recent lessons recorded yet.
            </div>
          )}
        </div>
      </section>
    </ConsolePageShell>
  )
}
