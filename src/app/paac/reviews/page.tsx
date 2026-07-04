import { ConsolePageShell } from '@/components/console-page-shell'
import { getPaacReviewConsoleSummary } from '@/server/paac-review-console'

function formatDate(ms: number | null): string {
  return ms ? new Date(ms).toLocaleString() : 'None'
}

export default async function PaacReviewsPage() {
  const summary = await getPaacReviewConsoleSummary()

  return (
    <ConsolePageShell
      eyebrow="PAAC"
      title="Review cycles"
      description="Inspect the review lifecycle, open work, and latest cycle metadata in a readable page."
      metrics={[
        { label: 'Review cycles', value: String(summary.reviewCycleCount), detail: summary.current },
        { label: 'Open', value: String(summary.openReviewCycleCount), detail: 'Cycles still waiting for closure' },
        { label: 'Completed', value: String(summary.completedReviewCycleCount), detail: 'Approved cycles' },
        { label: 'Rejected', value: String(summary.rejectedReviewCycleCount), detail: 'Rejected cycles' },
      ]}
      actions={[
        { href: '/paac', label: 'Back to console', tone: 'primary' },
        { href: '/api/paac/reviews', label: 'Review JSON' },
        { href: '/paac/worker-console', label: 'Worker console' },
        { href: '/paac/execution-layer', label: 'Execution layer' },
      ]}
      jumpLinks={[
        { href: '/paac/workers', label: 'Workers' },
        { href: '/paac/workspaces?projectId=PROJECT_ID', label: 'Workspaces' },
      ]}
      chips={['review lifecycle', 'approval', 'rejection', 'read-only']}
      note="This page mirrors the review-console summary in a human-readable layout. The raw JSON remains available from the API route."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="surface-panel-soft rounded-[18px] p-4 shadow-sm">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Latest cycle</div>
          <div className="mt-2 text-lg font-semibold">{summary.latestReviewCycleId ?? 'None yet'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{summary.current}</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <div className="rounded-2xl border border-border/60 bg-background/70 p-3">
              <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Pending</div>
              <div className="mt-2 text-2xl font-semibold">{summary.pendingReviewCycleCount}</div>
            </div>
            <div className="rounded-2xl border border-border/60 bg-background/70 p-3">
              <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Latest cycle id</div>
              <div className="mt-2 break-all text-sm font-medium">{summary.latestReviewCycleId ?? 'None'}</div>
            </div>
          </div>
        </section>

        <section className="surface-panel-soft rounded-[18px] p-4 shadow-sm">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Controls</div>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            {summary.controls.map((control) => (
              <li key={control} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
                {control}
              </li>
            ))}
          </ul>
          <div className="mt-4 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Evidence</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {summary.evidence.map((item) => (
              <span key={item} className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] text-primary">
                {item}
              </span>
            ))}
          </div>
        </section>
      </div>

      <section className="mt-4 surface-panel-soft rounded-[18px] p-4 shadow-sm">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Cycles</div>
        {summary.cycles.length > 0 ? (
          <div className="mt-3 grid gap-3">
            {summary.cycles.map((cycle) => (
              <article key={cycle.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold">{cycle.id}</div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {cycle.revieweeAgentId} {cycle.reviewerAgentId ? `· reviewer ${cycle.reviewerAgentId}` : '· no reviewer yet'}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-full border border-border/60 px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                      {cycle.status}
                    </span>
                    <span className="rounded-full border border-border/60 px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                      {cycle.trigger}
                    </span>
                  </div>
                </div>
                <dl className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                  <div className="flex items-center justify-between gap-3">
                    <dt>Conversation</dt>
                    <dd className="text-right text-foreground">{cycle.conversationId}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt>Created</dt>
                    <dd className="text-right text-foreground">{formatDate(cycle.createdAt)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt>Completed</dt>
                    <dd className="text-right text-foreground">{formatDate(cycle.completedAt)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt>Feedback</dt>
                    <dd className="text-right text-foreground">{cycle.feedback ?? 'None'}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-3 rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
            No review cycles have been created yet.
          </div>
        )}
      </section>
    </ConsolePageShell>
  )
}
