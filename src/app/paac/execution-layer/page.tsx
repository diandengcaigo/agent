import { ConsolePageShell } from '@/components/console-page-shell'
import { getPaacExecutionLayerSummary } from '@/server/paac-execution-layer'

function formatStatus(value: boolean): string {
  return value ? 'Ready' : 'Staged'
}

export default function PaacExecutionLayerPage() {
  const summary = getPaacExecutionLayerSummary()

  return (
    <ConsolePageShell
      eyebrow="PAAC"
      title="Execution layer"
      description="Inspect the worker-routing, workspace-binding, and recovery boundary as one staged control surface."
      metrics={[
        { label: 'Execution layer', value: formatStatus(summary.executionLayerReady), detail: summary.current },
        { label: 'Worker router', value: formatStatus(summary.workerRouterReady), detail: summary.checks[0]?.current ?? 'No router evidence' },
        { label: 'Workspace manager', value: formatStatus(summary.workspaceManagerReady), detail: summary.checks[1]?.current ?? 'No workspace evidence' },
        { label: 'Recovery path', value: formatStatus(summary.recoveryPathReady), detail: summary.checks[2]?.current ?? 'No recovery evidence' },
      ]}
      actions={[
        { href: '/paac', label: 'Back to console', tone: 'primary' },
        { href: '/api/paac/execution-layer', label: 'Execution JSON' },
        { href: '/paac/worker-console', label: 'Worker console' },
        { href: '/paac/reviews', label: 'Review cycles' },
      ]}
      jumpLinks={[
        { href: '/paac/workers', label: 'Workers' },
        { href: '/paac/workspaces?projectId=PROJECT_ID', label: 'Workspaces' },
        { href: '/paac/runs/latest/review', label: 'Latest review' },
      ]}
      chips={['worker routing', 'workspace binding', 'run review', 'recovery']}
      note="This page translates the execution-layer JSON into a readable operational summary. The detailed evidence still lives in the API route."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="surface-panel-soft rounded-[18px] p-4 shadow-sm">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Checks</div>
          <div className="mt-3 grid gap-3">
            {summary.checks.map((check) => (
              <div key={check.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{check.title}</div>
                    <div className="mt-1 text-sm font-medium">{check.current}</div>
                  </div>
                  <span className="rounded-full border border-border/60 px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                    {check.status}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">{check.target}</p>
              </div>
            ))}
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
    </ConsolePageShell>
  )
}
