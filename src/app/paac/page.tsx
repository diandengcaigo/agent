import { ConsolePageShell } from '@/components/console-page-shell'
import { getPaacExecutionLayerSummary } from '@/server/paac-execution-layer'
import { getPaacReviewConsoleSummary } from '@/server/paac-review-console'
import { getPaacWorkerConsoleSummary } from '@/server/paac-worker-console'
import { getPaacWorkerRegistrySnapshot } from '@/server/paac-worker-registry'
import { getLatestPaacRunReviewSummary } from '@/server/paac-run-review'

export default async function PaacConsolePage() {
  const [executionLayer, reviewConsole, workerConsole, workerRegistry, latestRunReview] = await Promise.all([
    Promise.resolve(getPaacExecutionLayerSummary()),
    getPaacReviewConsoleSummary(),
    getPaacWorkerConsoleSummary(),
    getPaacWorkerRegistrySnapshot(),
    getLatestPaacRunReviewSummary().catch(() => null),
  ])

  const latestRunLabel =
    latestRunReview?.status && latestRunReview.status !== 'missing'
      ? `${latestRunReview.runId} · ${latestRunReview.status}`
      : 'No completed run yet'

  return (
    <ConsolePageShell
      eyebrow="PAAC"
      title="AgentOps console"
      description="A compact entry point for the Vibemux-style execution surface: workers, workspaces, review, and recovery."
      metrics={[
        {
          label: 'Execution layer',
          value: executionLayer.executionLayerReady ? 'Ready' : 'Staged',
          detail: executionLayer.current,
        },
        {
          label: 'Workers',
          value: String(workerRegistry.summary.total),
          detail: workerRegistry.summary.current,
        },
        {
          label: 'Review cycles',
          value: String(reviewConsole.reviewCycleCount),
          detail: reviewConsole.current,
        },
        {
          label: 'Latest run review',
          value: latestRunLabel,
          detail:
            latestRunReview?.current ??
            'The latest run review surface is available even when no run has finished yet.',
        },
      ]}
      actions={[
        { href: '/management/paac', label: 'Open management surface', tone: 'primary' },
        { href: '/paac/execution-layer', label: 'Execution layer' },
        { href: '/paac/worker-console', label: 'Worker console' },
        { href: '/paac/reviews', label: 'Review cycles' },
      ]}
      jumpLinks={[
        { href: '/paac/workers', label: 'Workers' },
        { href: '/paac/workspaces?projectId=PROJECT_ID', label: 'Workspaces' },
        { href: '/paac/runs/latest/review', label: 'Latest review' },
      ]}
      chips={['worker routing', 'workspace binding', 'run review', 'recovery']}
      note="This page keeps the new execution slices visible without replacing the existing management control surface."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="surface-panel-soft rounded-[18px] p-4 shadow-sm">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Execution layer</div>
          <h2 className="mt-2 text-lg font-semibold">Worker routing and workspace binding</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{executionLayer.current}</p>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            {executionLayer.controls.map((control) => (
              <li key={control} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
                {control}
              </li>
            ))}
          </ul>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {executionLayer.checks.map((check) => (
              <div key={check.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{check.title}</div>
                <div className="mt-2 text-sm font-medium">{check.current}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="surface-panel-soft rounded-[18px] p-4 shadow-sm">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Worker console</div>
          <h2 className="mt-2 text-lg font-semibold">Review and recovery signals</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{workerConsole.current}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-border/60 bg-background/70 p-3">
              <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Open review cycles</div>
              <div className="mt-2 text-2xl font-semibold">{workerConsole.openReviewCycleCount}</div>
            </div>
            <div className="rounded-2xl border border-border/60 bg-background/70 p-3">
              <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Stale workers</div>
              <div className="mt-2 text-2xl font-semibold">{workerRegistry.summary.stale}</div>
            </div>
          </div>
          <div className="mt-4 space-y-2 text-sm text-muted-foreground">
            {workerConsole.controls.map((control) => (
              <div key={control} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
                {control}
              </div>
            ))}
          </div>
        </section>
      </div>
    </ConsolePageShell>
  )
}
