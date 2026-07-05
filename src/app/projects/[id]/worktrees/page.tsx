import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getPaacWorktreeLifecycleSummary } from '@/server/paac-worktree-lifecycle'

type ProjectPageParams = {
  id: string
}

export default async function ProjectWorktreesPage({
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
        title={`Worktrees not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Worktrees', value: 'Missing', detail: 'No project context available.' },
          { label: 'Repo root', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['worktrees', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const summary = await getPaacWorktreeLifecycleSummary(projectId).catch(() => null)

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} worktrees`}
      description="Inspect git-backed worktree lifecycle so isolated execution stays attached to the project workspace."
      metrics={[
        { label: 'Worktrees', value: String(summary?.worktreeCount ?? 0), detail: summary?.current ?? 'No summary loaded yet' },
        { label: 'Repo root', value: summary?.repoRoot ?? 'None', detail: summary?.workspacePath ?? 'No workspace path loaded' },
        { label: 'Branch', value: summary?.currentBranch ?? 'None', detail: summary?.detachedHead ? 'Detached head' : 'Branch bound' },
        { label: 'Status', value: summary?.status ?? 'warn', detail: summary?.isGitRepo ? 'Git repo visible' : 'Git repo missing or not yet initialized' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/projects/${encodeURIComponent(projectId)}/workspace`, label: 'Open workspace' },
        { href: `/projects/${encodeURIComponent(projectId)}/worker-console`, label: 'Open worker console' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/worktrees`, label: 'Worktree JSON' },
      ]}
      jumpLinks={[
        { href: '#summary', label: 'Summary' },
        { href: '#worktrees', label: 'Worktrees' },
      ]}
      chips={['worktree lifecycle', 'isolated execution', 'git branch', 'workspace']}
      note="This page keeps the project's git-backed execution boundary visible, so worktree creation and cleanup stay tied to the same project workspace."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="summary" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Summary</div>
          <div className="mt-2 text-lg font-semibold">{summary?.current ?? 'No summary loaded.'}</div>
          <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <dt>Workspace</dt>
              <dd className="text-right text-foreground">{summary?.workspacePath ?? 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Git repo</dt>
              <dd className="text-right text-foreground">{summary?.isGitRepo ? 'Yes' : 'No'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Detached head</dt>
              <dd className="text-right text-foreground">{summary?.detachedHead ? 'Yes' : 'No'}</dd>
            </div>
          </dl>
        </section>
        <section id="worktrees" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Worktrees</div>
          <div className="mt-2 text-lg font-semibold">{summary?.worktreeCount ?? 0} registered worktree(s)</div>
          <div className="mt-4 space-y-2">
            {(summary?.worktrees ?? []).slice(0, 6).map((worktree) => (
              <div key={worktree.path} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2 text-sm">
                <div className="font-medium">{worktree.branch ?? 'detached'}</div>
                <div className="text-xs text-muted-foreground">{worktree.path}</div>
              </div>
            ))}
            {(summary?.worktrees.length ?? 0) === 0 ? (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                No worktrees registered yet.
              </div>
            ) : null}
          </div>
        </section>
      </div>

      <section className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Controls</div>
        <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
          {(summary?.controls ?? []).map((control) => (
            <li key={control} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
              {control}
            </li>
          ))}
        </ul>
        <div className="mt-4 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Evidence</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {(summary?.evidence ?? []).map((item) => (
            <span key={item} className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] text-primary">
              {item}
            </span>
          ))}
        </div>
      </section>
    </ConsolePageShell>
  )
}
