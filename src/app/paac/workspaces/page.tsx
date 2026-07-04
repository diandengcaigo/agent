import { ConsolePageShell } from '@/components/console-page-shell'
import { getPaacWorkspaceManagerSummary } from '@/server/paac-workspace-manager'

type WorkspacesParams = {
  projectId?: string
  conversationId?: string
}

export default async function PaacWorkspacesPage({
  searchParams,
}: {
  searchParams?: Promise<WorkspacesParams>
}) {
  const resolvedSearchParams = searchParams ? await searchParams : {}
  const projectId = resolvedSearchParams.projectId?.trim() ?? ''
  const conversationId = resolvedSearchParams.conversationId?.trim() ?? undefined

  const summary = projectId
    ? await getPaacWorkspaceManagerSummary(projectId, conversationId).catch((error) => ({
        error: error instanceof Error ? error.message : String(error),
      }))
    : null

  const summaryLabel =
    summary && 'error' in summary
      ? summary.error
      : summary
        ? summary.current
        : 'Pass ?projectId=... to inspect the workspace binding for a specific project.'

  return (
    <ConsolePageShell
      eyebrow="PAAC"
      title="Workspace manager"
      description="Inspect the project workspace binding boundary and its recovery surfaces."
      metrics={[
        { label: 'Project id', value: projectId || 'Unset', detail: 'Provide projectId in the query string.' },
        {
          label: 'Workspace source',
          value: summary && !('error' in summary) ? summary.workspaceSource : 'Unknown',
          detail: summaryLabel,
        },
        {
          label: 'Workspace bound',
          value: summary && !('error' in summary) && summary.workspaceBound ? 'Yes' : 'No',
          detail: summary && !('error' in summary) ? summary.workspacePath ?? 'No resolved workspace yet' : 'No binding summary yet',
        },
        {
          label: 'Workspace present',
          value: summary && !('error' in summary) && summary.workspacePresent ? 'Yes' : 'No',
          detail: summary && !('error' in summary) ? summary.workspaceMode ?? 'No workspace mode' : 'No workspace summary yet',
        },
      ]}
      actions={[
        { href: '/management/paac', label: 'Back to management', tone: 'primary' },
        { href: '/api/paac/workspaces', label: 'Workspace JSON' },
        { href: '/api/paac/workspace-maintenance', label: 'Maintenance JSON' },
        { href: '/api/paac/worktrees', label: 'Worktree JSON' },
      ]}
      jumpLinks={[
        { href: '/paac', label: 'Console' },
        { href: '/paac/workers', label: 'Workers' },
      ]}
      chips={['project binding', 'cleanup', 'restore', 'worktree']}
      note="The page stays read-only. Use the API routes or the management surface to perform binding or maintenance actions."
    >
      {summary && 'error' in summary ? (
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          {summary.error}
        </div>
      ) : summary ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Workspace summary</div>
            <div className="mt-2 text-lg font-semibold">{summary.projectName ?? summary.projectId}</div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{summary.current}</p>
            <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
              <div className="flex items-center justify-between gap-3">
                <dt>Conversation</dt>
                <dd className="text-right text-foreground">{summary.conversationId ?? 'None'}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt>Resolved workspace</dt>
                <dd className="text-right text-foreground">{summary.resolvedWorkspaceId ?? 'None'}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt>Workspace mode</dt>
                <dd className="text-right text-foreground">{summary.workspaceMode ?? 'None'}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt>Status</dt>
                <dd className="text-right text-foreground">{summary.status}</dd>
              </div>
            </dl>
          </section>
          <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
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
      ) : (
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          Open this page with <code className="rounded bg-muted px-1.5 py-0.5">?projectId=...</code> to inspect a specific workspace binding.
        </div>
      )}
    </ConsolePageShell>
  )
}
