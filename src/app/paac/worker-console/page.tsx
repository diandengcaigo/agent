import { ConsolePageShell } from '@/components/console-page-shell'
import { getPaacWorkerConsoleSummary } from '@/server/paac-worker-console'

export default async function PaacWorkerConsolePage() {
  const summary = await getPaacWorkerConsoleSummary()

  return (
    <ConsolePageShell
      eyebrow="PAAC"
      title="Worker console"
      description="Inspect the review-cycle and recovery summary that backs the worker console surface."
      metrics={[
        { label: 'Review cycles', value: String(summary.reviewCycleCount), detail: summary.current },
        { label: 'Open cycles', value: String(summary.openReviewCycleCount), detail: 'Pending review work' },
        { label: 'Workspace guards', value: String(summary.workspaceGuardSignals), detail: 'Isolation evidence count' },
        { label: 'Control signals', value: String(summary.controlSurfaceSignals), detail: 'Operator surfaces discovered' },
      ]}
      actions={[
        { href: '/paac', label: 'Back to console', tone: 'primary' },
        { href: '/api/paac/worker-console', label: 'Worker JSON' },
        { href: '/paac/reviews', label: 'Review cycles' },
        { href: '/paac/execution-layer', label: 'Execution layer' },
      ]}
      jumpLinks={[
        { href: '/paac/workers', label: 'Workers' },
        { href: '/paac/workspaces?projectId=PROJECT_ID', label: 'Workspaces' },
        { href: '/paac/runs/latest/review', label: 'Latest review' },
      ]}
      chips={['review console', 'workspace guards', 'recovery', 'read-only']}
      note="This page is a human-readable wrapper around the worker-console summary. It keeps the underlying API endpoint available for raw JSON."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="surface-panel-soft rounded-[18px] p-4 shadow-sm">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Overview</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{summary.current}</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <div className="rounded-2xl border border-border/60 bg-background/70 p-3">
              <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Restore preview</div>
              <div className="mt-2 text-sm font-medium">{summary.restorePreviewRoutePresent ? 'Present' : 'Missing'}</div>
            </div>
            <div className="rounded-2xl border border-border/60 bg-background/70 p-3">
              <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Restore confirm</div>
              <div className="mt-2 text-sm font-medium">{summary.restoreConfirmRoutePresent ? 'Present' : 'Missing'}</div>
            </div>
            <div className="rounded-2xl border border-border/60 bg-background/70 p-3">
              <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Backup route</div>
              <div className="mt-2 text-sm font-medium">{summary.backupRoutePresent ? 'Present' : 'Missing'}</div>
            </div>
            <div className="rounded-2xl border border-border/60 bg-background/70 p-3">
              <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Runbook</div>
              <div className="mt-2 text-sm font-medium">{summary.recoveryRunbookPresent ? 'Present' : 'Missing'}</div>
            </div>
          </div>
        </section>

        <section className="surface-panel-soft rounded-[18px] p-4 shadow-sm">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Review cycle ids</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {summary.reviewCycleIds.length > 0 ? (
              summary.reviewCycleIds.map((id) => (
                <span key={id} className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] text-primary">
                  {id}
                </span>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-2 text-sm text-muted-foreground">
                No review cycles recorded yet.
              </div>
            )}
          </div>
          <div className="mt-4 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Controls</div>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            {summary.controls.map((control) => (
              <li key={control} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
                {control}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </ConsolePageShell>
  )
}
