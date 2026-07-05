import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getLatestProjectDiffReviewSummary } from '@/server/project-diff-review'

type ProjectPageParams = {
  id: string
}

export default async function ProjectDiffReviewPage({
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
        title={`Diff review not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Diff artifact', value: 'Missing', detail: 'No project context available.' },
          { label: 'Hunks', value: '0', detail: 'No diff payload available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['diff review', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const summary = await getLatestProjectDiffReviewSummary(projectId)

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} diff review`}
      description="Inspect the latest diff artifact captured for this project and review the stored patch payload."
      metrics={[
        { label: 'Artifact', value: summary.artifactId ?? 'Missing', detail: summary.current },
        { label: 'Hunks', value: String(summary.hunkCount), detail: `${summary.addedLineCount} added / ${summary.removedLineCount} removed` },
        { label: 'Applied', value: summary.applied ? 'Yes' : 'No', detail: summary.targetArtifactId ?? 'No target artifact' },
        { label: 'Status', value: summary.status, detail: summary.error ?? 'Project diff review summary resolved successfully.' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/diff-review`, label: 'Diff review JSON' },
        {
          href: summary.artifactId ? `/api/artifacts/${encodeURIComponent(summary.artifactId)}` : '/api/artifacts',
          label: 'Artifact JSON',
        },
        { href: `/projects/${encodeURIComponent(projectId)}/run-review`, label: 'Open run review' },
        { href: `/projects/${encodeURIComponent(projectId)}/workspace`, label: 'Open workspace' },
      ]}
      jumpLinks={[
        { href: '#summary', label: 'Summary' },
        { href: '#hunks', label: 'Hunks' },
      ]}
      chips={['git diff review', 'artifact diff', 'patch payload', 'project scoped']}
      note="This page keeps the latest stored diff artifact visible so patch review stays attached to the project that produced it."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="summary" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Summary</div>
          <div className="mt-2 text-lg font-semibold">{summary.current}</div>
          <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <dt>Conversation</dt>
              <dd className="text-right text-foreground">{summary.conversationTitle ?? summary.conversationId ?? 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Target artifact</dt>
              <dd className="text-right text-foreground">{summary.targetArtifactId ?? 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Created</dt>
              <dd className="text-right text-foreground">{summary.createdAt ? new Date(summary.createdAt).toLocaleString() : 'None'}</dd>
            </div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/api/projects/${encodeURIComponent(projectId)}/worktrees`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open worktrees
            </Link>
            <Link
              href={`/api/projects/${encodeURIComponent(projectId)}/run-review`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Run review JSON
            </Link>
          </div>
        </section>

        <section id="hunks" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Hunks</div>
          <div className="mt-2 text-lg font-semibold">{summary.hunkCount} stored diff hunk(s)</div>
          <div className="mt-4 space-y-3">
            {summary.hunks.length > 0 ? (
              summary.hunks.map((hunk, index) => (
                <article key={`${hunk.oldStart}:${hunk.newStart}:${index}`} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                  <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                    <div className="font-mono">@@ -{hunk.oldStart},{hunk.oldLines} +{hunk.newStart},{hunk.newLines} @@</div>
                    <div>{hunk.addedLineCount} added / {hunk.removedLineCount} removed</div>
                  </div>
                  <pre className="mt-3 overflow-auto rounded-xl bg-muted/40 p-3 text-[11px] leading-5 text-foreground">
{hunk.lines.join('\n')}
                  </pre>
                </article>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                No diff hunks recorded yet.
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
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
          {summary.evidenceRefs.map((item) => (
            <span key={item} className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] text-primary">
              {item}
            </span>
          ))}
        </div>
      </section>
    </ConsolePageShell>
  )
}
