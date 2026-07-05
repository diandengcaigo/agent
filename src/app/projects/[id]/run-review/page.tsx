import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getLatestProjectPaacRunReviewSummary } from '@/server/paac-run-review'
import { getProjectSideEffectLedgerSummary } from '@/server/project-side-effect-ledger'

import { ProjectSideEffectLedgerPanel } from '../project-side-effect-ledger-panel'

type ProjectPageParams = {
  id: string
}

export default async function ProjectRunReviewPage({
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
        title={`Run review not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Run', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
          { label: 'Evidence', value: '0', detail: 'No run review evidence available.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['run-review', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const [summary, sideEffectSummary] = await Promise.all([
    getLatestProjectPaacRunReviewSummary(projectId),
    getProjectSideEffectLedgerSummary(projectId).catch(() => null),
  ])

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} run review`}
      description="Latest execution result review for this project, tied to the newest run visible in the conversation-backed workspace."
      metrics={[
        { label: 'Run id', value: summary.runId, detail: summary.current },
        { label: 'Status', value: summary.status, detail: summary.error ?? 'Project run review summary resolved successfully.' },
        { label: 'Changed files', value: String(summary.evidence.fileChangeCount), detail: summary.evidence.changedFiles.join(', ') || 'None' },
        { label: 'Commands', value: String(summary.evidence.commandCount), detail: summary.evidence.commands.join(', ') || 'None' },
      ]}
      actions={[
        { href: `/paac/runs/${encodeURIComponent(summary.runId)}/review`, label: 'Open exact run', tone: 'primary' },
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard' },
        { href: `/projects/${encodeURIComponent(projectId)}/artifacts`, label: 'Open artifacts' },
        { href: `/projects/${encodeURIComponent(projectId)}/diff-review`, label: 'Open diff review' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/run-review`, label: 'Project run JSON' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/side-effects`, label: 'Project side-effects JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/worker-console`, label: 'Open worker console' },
        { href: `/projects/${encodeURIComponent(projectId)}/workspace`, label: 'Open workspace' },
        { href: `/projects/${encodeURIComponent(projectId)}/worktrees`, label: 'Open worktrees' },
      ]}
      jumpLinks={[
        { href: '#summary', label: 'Summary' },
        { href: '#evidence', label: 'Evidence' },
      ]}
      chips={['run review', 'diff', 'commands', 'project scoped']}
      note="This page keeps the latest run review visible at the project level so worker routing and workspace binding stay connected to actual execution."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="summary" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Run summary</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{summary.current}</p>
          <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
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
        <section id="evidence" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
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
          <div className="mt-4 text-xs text-muted-foreground">
            Latest run status tone: <span className="font-medium text-foreground">{summary.statusTone}</span>
          </div>
        </section>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ProjectSideEffectLedgerPanel projectId={projectId} summary={sideEffectSummary} />
        <section className="rounded-[18px] border border-dashed border-border/70 p-4 text-sm text-muted-foreground">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Recovery hint</div>
          <p className="mt-2 leading-6">
            Project run review now surfaces the conversation-scoped side-effect ledger so recoverable file writes and their
            compensation state stay visible next to the latest execution result.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={`/projects/${encodeURIComponent(projectId)}/recovery`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open recovery center
            </a>
            <a
              href={`/projects/${encodeURIComponent(projectId)}/workspace`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open workspace
            </a>
          </div>
        </section>
      </div>
      <div className="mt-4 rounded-[18px] border border-dashed border-border/70 p-4 text-sm text-muted-foreground">
        Use this view to trace the current project execution result back to the exact run review and the workspace state that
        produced it.
      </div>
    </ConsolePageShell>
  )
}
