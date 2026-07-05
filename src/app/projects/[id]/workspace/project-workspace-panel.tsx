'use client'

import { useState } from 'react'

import { ConsolePageShell } from '@/components/console-page-shell'
import { ProjectSideEffectLedgerPanel } from '../project-side-effect-ledger-panel'

import type { ProjectSideEffectLedgerSummary } from '@/server/project-side-effect-ledger'

type ProjectWorkspaceSummary = {
  projectId: string
  projectName: string | null
  conversationId: string | null
  projectWorkspaceId: string | null
  resolvedWorkspaceId: string | null
  workspaceSource: 'project' | 'conversation' | 'none'
  workspacePresent: boolean
  workspaceBound: boolean
  workspaceMode: 'local' | 'sandbox' | null
  workspacePath: string | null
  status: 'pass' | 'warn'
  current: string
  controls: string[]
  evidence: string[]
}

type ProjectWorkspacePanelProps = {
  projectId: string
  projectName: string
  primaryConversationId: string | null
  summary: ProjectWorkspaceSummary | null
  sideEffectSummary: ProjectSideEffectLedgerSummary | null
}

export function ProjectWorkspacePanel({
  projectId,
  projectName,
  primaryConversationId,
  summary,
  sideEffectSummary,
}: ProjectWorkspacePanelProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [snapshot, setSnapshot] = useState<ProjectWorkspaceSummary | null>(summary)

  async function bindWorkspace(): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/paac/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          ...(primaryConversationId ? { conversationId: primaryConversationId } : {}),
        }),
      })
      const payload = (await response.json().catch(() => null)) as
        | { summary?: ProjectWorkspaceSummary; error?: string }
        | null

      if (!response.ok) {
        throw new Error(payload?.error ?? `Failed to bind workspace (${response.status})`)
      }

      setSnapshot(payload?.summary ?? null)
    } catch (bindError) {
      setError(bindError instanceof Error ? bindError.message : 'Failed to bind workspace')
    } finally {
      setBusy(false)
    }
  }

  const activeSummary = snapshot ?? summary

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${projectName} workspace`}
      description="Inspect and bind the project workspace boundary so local execution stays attached to the right project."
      metrics={[
        { label: 'Project', value: projectId, detail: 'Workspace control surface' },
        { label: 'Source', value: activeSummary?.workspaceSource ?? 'unknown', detail: activeSummary?.current ?? 'No summary loaded yet' },
        { label: 'Bound', value: activeSummary?.workspaceBound ? 'Yes' : 'No', detail: activeSummary?.workspacePath ?? 'No resolved workspace path' },
        { label: 'Present', value: activeSummary?.workspacePresent ? 'Yes' : 'No', detail: activeSummary?.workspaceMode ?? 'No workspace mode' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/projects/${encodeURIComponent(projectId)}/tasks`, label: 'Open tasks board' },
        { href: `/projects/${encodeURIComponent(projectId)}/worker-console`, label: 'Open worker console' },
        { href: `/projects/${encodeURIComponent(projectId)}/artifacts`, label: 'Open artifacts' },
        { href: `/projects/${encodeURIComponent(projectId)}/workspaces`, label: 'Open workspaces' },
        { href: `/projects/${encodeURIComponent(projectId)}/diff-review`, label: 'Open diff review' },
        { href: `/projects/${encodeURIComponent(projectId)}/worktrees`, label: 'Open worktrees' },
        { href: `/paac/workspaces?projectId=${encodeURIComponent(projectId)}`, label: 'Open PAAC workspace manager' },
        { href: '/api/paac/workspaces', label: 'Workspace JSON' },
      ]}
      jumpLinks={[
        { href: '#binding', label: 'Binding' },
        { href: '#controls', label: 'Controls' },
        { href: '#evidence', label: 'Evidence' },
      ]}
      chips={['workspace binding', 'project workspace', 'recovery', 'worktree']}
      note="This surface keeps the project workspace boundary visible and lets you bind the project to its primary conversation workspace when needed."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="binding" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Binding</div>
          <div className="mt-2 text-lg font-semibold">{activeSummary?.status ?? 'unknown'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{activeSummary?.current ?? 'No workspace summary loaded.'}</p>
          <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <dt>Conversation</dt>
              <dd className="text-right text-foreground">{activeSummary?.conversationId ?? primaryConversationId ?? 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Project workspace</dt>
              <dd className="text-right text-foreground">{activeSummary?.projectWorkspaceId ?? 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Resolved workspace</dt>
              <dd className="text-right text-foreground">{activeSummary?.resolvedWorkspaceId ?? 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Workspace path</dt>
              <dd className="max-w-[18rem] truncate text-right text-foreground">{activeSummary?.workspacePath ?? 'None'}</dd>
            </div>
          </dl>
          {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
          <button
            type="button"
            onClick={() => void bindWorkspace()}
            disabled={busy || !primaryConversationId}
            className="mt-4 rounded-full border border-primary/20 bg-primary px-4 py-2 text-sm text-primary-foreground shadow-md shadow-primary/15 transition hover:-translate-y-0.5 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy
              ? 'Binding workspace…'
              : primaryConversationId
                ? 'Bind workspace to project'
                : 'Primary conversation required'}
          </button>
          {!primaryConversationId ? (
            <p className="mt-3 text-xs leading-5 text-muted-foreground">
              The project does not have a primary conversation yet, so no workspace binding can be created from this page.
            </p>
          ) : null}
        </section>

        <section id="controls" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Controls</div>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            {(activeSummary?.controls ?? []).map((control) => (
              <li key={control} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
                {control}
              </li>
            ))}
          </ul>
          <div className="mt-4 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Evidence</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {(activeSummary?.evidence ?? []).map((item) => (
              <span key={item} className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] text-primary">
                {item}
              </span>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-4">
        <ProjectSideEffectLedgerPanel projectId={projectId} summary={sideEffectSummary} />
      </div>

      <section id="evidence" className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Workspace evidence</div>
        <div className="mt-2 text-lg font-semibold">Workspace binding audit trail</div>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          The project workspace page stays aligned with the current PAAC workspace manager summary, so the binding state can
          be reviewed before and after the bind action.
        </p>
      </section>
    </ConsolePageShell>
  )
}
