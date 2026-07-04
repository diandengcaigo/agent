import { ConsolePageShell } from '@/components/console-page-shell'
import { getPaacRunReviewSummary } from '@/server/paac-run-review'

type RunReviewParams = {
  runId: string
}

export default async function PaacRunReviewPage({
  params,
}: {
  params?: Promise<RunReviewParams>
}) {
  const resolvedParams = params ? await params : { runId: 'unknown' }
  const summary = await getPaacRunReviewSummary(resolvedParams.runId)

  return (
    <ConsolePageShell
      eyebrow="PAAC"
      title={`Run review · ${summary.runId}`}
      description="Inspect the exact run, its changed files, commands, ownership state, and review controls."
      metrics={[
        { label: 'Status', value: summary.status, detail: summary.current },
        { label: 'Changed files', value: String(summary.evidence.fileChangeCount), detail: summary.evidence.changedFiles.join(', ') || 'None' },
        { label: 'Commands', value: String(summary.evidence.commandCount), detail: summary.evidence.commands.join(', ') || 'None' },
        { label: 'Artifacts', value: String(summary.evidence.artifactCount), detail: 'Evidence collected from task result and side effects.' },
      ]}
      actions={[
        { href: '/paac/runs/latest/review', label: 'Open latest review', tone: 'primary' },
        { href: '/api/paac/runs/latest/review', label: 'Latest review JSON' },
        { href: '/management/paac', label: 'Back to management' },
      ]}
      jumpLinks={[
        { href: '/paac', label: 'Console' },
        { href: '/paac/workers', label: 'Workers' },
      ]}
      chips={['run review', 'ownership', 'diff', 'commands']}
      note="This page mirrors the underlying review API so the latest run can be inspected without leaving the PAAC surface."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Run details</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{summary.current}</p>
          <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <dt>Project</dt>
              <dd className="text-right text-foreground">{summary.projectName ?? summary.projectId ?? 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Agent</dt>
              <dd className="text-right text-foreground">{summary.agentName ?? summary.agentId ?? 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Started</dt>
              <dd className="text-right text-foreground">{summary.startedAt ? new Date(summary.startedAt).toLocaleString() : 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Finished</dt>
              <dd className="text-right text-foreground">{summary.finishedAt ? new Date(summary.finishedAt).toLocaleString() : 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Review tone</dt>
              <dd className="text-right text-foreground">{summary.statusTone}</dd>
            </div>
          </dl>
        </section>
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Evidence</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {summary.evidence.changedFiles.length > 0 ? (
              summary.evidence.changedFiles.map((file) => (
                <span key={file} className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] text-primary">
                  {file}
                </span>
              ))
            ) : (
              <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] text-muted-foreground">No file changes</span>
            )}
          </div>
          <div className="mt-4 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Controls</div>
          <ul className="mt-2 space-y-2 text-sm text-muted-foreground">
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
