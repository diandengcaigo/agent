import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getProjectContextBrokerSummary } from '@/server/project-context-broker-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectContextBrokerPage({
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
        title={`Context broker not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Context', value: 'Missing', detail: 'No project context available.' },
          { label: 'Snapshot', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['context broker', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const summary = await getProjectContextBrokerSummary(projectId)

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} context broker`}
      description="Inspect the primary conversation context and the compacted merge plan for the project."
      metrics={[
        { label: 'Status', value: summary.status, detail: summary.reason ?? summary.nextStep },
        { label: 'Conversation', value: summary.primaryConversationId ?? 'None', detail: 'Primary conversation' },
        { label: 'Blockers', value: String(summary.blockers.length), detail: summary.blockers[0] ?? 'None' },
        { label: 'Summary', value: summary.snapshot?.latestSummary ? 'Present' : 'Missing', detail: summary.snapshot?.status ?? 'No snapshot' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/context-broker`, label: 'Context broker JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/workspace`, label: 'Open workspace' },
        { href: `/projects/${encodeURIComponent(projectId)}/worktrees`, label: 'Open worktrees' },
      ]}
      jumpLinks={[
        { href: '#snapshot', label: 'Snapshot' },
        { href: '#compaction', label: 'Compaction' },
      ]}
      chips={['context broker', 'compaction', 'merge preview', 'primary conversation']}
      note="The context broker makes the project's conversational context explicit so compaction decisions stay visible."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="snapshot" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Snapshot</div>
          <div className="mt-2 text-lg font-semibold">{summary.snapshot?.status ?? 'Missing'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {summary.snapshot?.latestSummary?.summary ?? summary.reason ?? 'No snapshot available.'}
          </p>
          <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <dt>Merge candidate count</dt>
              <dd className="text-right text-foreground">{summary.snapshot?.mergeCandidateCount ?? 0}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Latest summary</dt>
              <dd className="text-right text-foreground">{summary.snapshot?.latestSummary ? 'Present' : 'Missing'}</dd>
            </div>
          </dl>
        </section>

        <section id="compaction" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Compaction</div>
          <div className="mt-2 text-lg font-semibold">{summary.compactionPlan?.action ?? 'Unavailable'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{summary.compactionPlan?.reason ?? 'No compaction plan available.'}</p>
          <div className="mt-4 space-y-2">
            {(summary.compactionPlan?.candidateMessageIds ?? []).slice(0, 6).map((candidateId) => (
              <div key={candidateId} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2 text-sm text-muted-foreground">
                {candidateId}
              </div>
            ))}
            {summary.compactionPlan?.candidateCount === 0 ? (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                No compaction candidates available.
              </div>
            ) : null}
          </div>
        </section>
      </div>

      <section className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Controls</div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/workspace`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open workspace
          </Link>
          <Link
            href={`/api/projects/${encodeURIComponent(projectId)}/context-broker`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Context JSON
          </Link>
        </div>
      </section>
    </ConsolePageShell>
  )
}
