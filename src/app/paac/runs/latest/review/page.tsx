import { ConsolePageShell } from '@/components/console-page-shell'
import { getLatestPaacRunReviewSummary } from '@/server/paac-run-review'

export default async function LatestPaacRunReviewPage() {
  const summary = await getLatestPaacRunReviewSummary()

  return (
    <ConsolePageShell
      eyebrow="PAAC"
      title="Latest run review"
      description="The newest run review summary, with changed files, commands, and ownership evidence."
      metrics={[
        { label: 'Run id', value: summary.runId, detail: summary.current },
        { label: 'Status', value: summary.status, detail: summary.error ?? 'Latest run review summary resolved successfully.' },
        { label: 'Changed files', value: String(summary.evidence.fileChangeCount), detail: summary.evidence.changedFiles.join(', ') || 'None' },
        { label: 'Commands', value: String(summary.evidence.commandCount), detail: summary.evidence.commands.join(', ') || 'None' },
      ]}
      actions={[
        { href: `/paac/runs/${encodeURIComponent(summary.runId)}/review`, label: 'Open exact run', tone: 'primary' },
        { href: '/api/paac/runs/latest/review', label: 'Latest review JSON' },
        { href: '/management/paac', label: 'Back to management' },
      ]}
      jumpLinks={[
        { href: '/paac', label: 'Console' },
        { href: '/paac/workers', label: 'Workers' },
      ]}
      chips={['review result', 'diff summary', 'takeover', 'release']}
      note="This page is the human review surface for the newest run. It stays read-only and points to the exact run view when you need to inspect a specific execution."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Run summary</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{summary.current}</p>
          <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <dt>Project</dt>
              <dd className="text-right text-foreground">{summary.projectName ?? summary.projectId ?? 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Conversation</dt>
              <dd className="text-right text-foreground">{summary.conversationId ?? 'None'}</dd>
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
          </dl>
        </section>
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Evidence refs</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {summary.evidenceRefs.map((item) => (
              <span key={item} className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] text-primary">
                {item}
              </span>
            ))}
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
