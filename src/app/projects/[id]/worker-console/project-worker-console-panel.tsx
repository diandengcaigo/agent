'use client'

import Link from 'next/link'
import { useState } from 'react'

import { ConsolePageShell } from '@/components/console-page-shell'

type WorkerConsoleSummary = {
  projectId: string
  projectName: string | null
  conversationId: string | null
  workerId: string | null
  workerStatus: string | null
  workerCapabilityTags: string[]
  workerLeaseOwner: string | null
  workerPresent: boolean
  readyTaskCount: number
  admittedWorktreeCount: number
  workspacePresent: boolean
  workspaceMode: 'local' | 'sandbox' | null
  workspacePath: string | null
  status: 'pass' | 'warn'
  current: string
  controls: string[]
  evidence: string[]
  readyTaskIds: string[]
}

type WorkerRegistrySummary = {
  total: number
  online: number
  busy: number
  standby: number
  offline: number
  stale: number
  status: 'pass' | 'warn'
  current: string
  controls: string[]
  evidence: string[]
  workerIds: string[]
  staleWorkerIds: string[]
}

type WorkspaceSummary = {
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

type WorkerConsoleResponse = {
  router: WorkerConsoleSummary
  claimedTask: { id: string; title: string; status: string; kind: string } | null
  workspace: WorkspaceSummary | null
  worktreeReservation: { id: string; resourceKey: string } | null
  worker: {
    id: string
    name: string
    status: string
    capabilityTags: string[]
    leaseOwner: string | null
    heartbeatAt: number
  } | null
}

type ProjectWorkerConsolePanelProps = {
  projectId: string
  projectName: string
  workerIds: string[]
  registry: WorkerRegistrySummary
  routerSummary: WorkerConsoleSummary | null
  workspaceSummary: WorkspaceSummary | null
}

function pickDefaultWorker(workerIds: string[], routerWorkerId: string | null): string {
  return routerWorkerId ?? workerIds[0] ?? ''
}

export function ProjectWorkerConsolePanel({
  projectId,
  projectName,
  workerIds,
  registry,
  routerSummary,
  workspaceSummary,
}: ProjectWorkerConsolePanelProps) {
  const [workerId, setWorkerId] = useState(() => pickDefaultWorker(workerIds, routerSummary?.workerId ?? null))
  const [routeResponse, setRouteResponse] = useState<WorkerConsoleResponse | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const activeRouter = routeResponse?.router ?? routerSummary
  const activeWorkspace = routeResponse?.workspace ?? workspaceSummary

  async function routeWorkerTask(): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/worker-console`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, workerId }),
      })
      const payload = (await response.json().catch(() => null)) as
        | { error?: string; router?: WorkerConsoleSummary }
        | WorkerConsoleResponse
        | null

      if (!response.ok) {
        throw new Error((payload as { error?: string } | null)?.error ?? `Failed to route worker task (${response.status})`)
      }
      setRouteResponse(payload as WorkerConsoleResponse)
    } catch (routeError) {
      setError(routeError instanceof Error ? routeError.message : 'Failed to route worker task')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${projectName} worker console`}
      description="Route worker claims, inspect workspace binding, and keep execution state visible from the project surface."
      metrics={[
        { label: 'Workers', value: String(registry.total), detail: registry.current },
        { label: 'Ready tasks', value: String(activeRouter?.readyTaskCount ?? 0), detail: activeRouter?.current ?? 'No router summary loaded' },
        { label: 'Workspace', value: activeWorkspace?.workspaceBound ? 'Bound' : 'Unbound', detail: activeWorkspace?.workspacePath ?? 'No workspace path loaded' },
        { label: 'Selected worker', value: workerId || 'Unset', detail: activeRouter?.workerStatus ?? 'No worker selected' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/projects/${encodeURIComponent(projectId)}/run-review`, label: 'Open run review' },
        { href: `/projects/${encodeURIComponent(projectId)}/diff-review`, label: 'Open diff review' },
        { href: `/projects/${encodeURIComponent(projectId)}/artifacts`, label: 'Open artifacts' },
        { href: `/projects/${encodeURIComponent(projectId)}/workspace`, label: 'Open workspace' },
        { href: `/projects/${encodeURIComponent(projectId)}/tasks`, label: 'Open tasks board' },
        { href: `/projects/${encodeURIComponent(projectId)}/worktrees`, label: 'Open worktrees' },
        { href: `/paac/workers`, label: 'PAAC workers' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/worker-console`, label: 'Project worker JSON' },
      ]}
      jumpLinks={[
        { href: '#routing', label: 'Routing' },
        { href: '#workers', label: 'Workers' },
        { href: '#workspace', label: 'Workspace' },
      ]}
      chips={['worker routing', 'workspace binding', 'task claim', 'execution']}
      note="This page is a project-level control surface over the existing worker registry and router. It does not replace the PAAC console."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="routing" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Routing</div>
          <div className="mt-2 text-lg font-semibold">Route a worker to a ready task</div>
          <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <label className="grid gap-2">
              <span className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Worker id</span>
              <input
                value={workerId}
                onChange={(event) => setWorkerId(event.target.value)}
                list="project-worker-ids"
                className="rounded-[14px] border border-border/70 bg-background/80 px-3 py-2 text-sm outline-none transition focus:border-primary/40"
                placeholder="worker_123"
              />
            </label>
            <div className="flex items-end">
              <button
                type="button"
                onClick={() => void routeWorkerTask()}
                disabled={busy || workerId.trim().length === 0}
                className="rounded-full border border-primary/20 bg-primary px-4 py-2 text-sm text-primary-foreground shadow-md shadow-primary/15 transition hover:-translate-y-0.5 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? 'Routing…' : 'Route worker task'}
              </button>
            </div>
          </div>
          <datalist id="project-worker-ids">
            {workerIds.map((id) => (
              <option key={id} value={id} />
            ))}
          </datalist>
          {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            The router uses the current project, the selected worker, and the bound workspace to claim a ready task.
          </p>
          {routeResponse?.claimedTask ? (
            <div className="mt-4 rounded-2xl border border-border/60 bg-background/70 p-3">
              <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Claimed task</div>
              <div className="mt-1 text-sm font-medium">{routeResponse.claimedTask.title}</div>
              <div className="mt-1 text-xs text-muted-foreground">
                {routeResponse.claimedTask.kind} · {routeResponse.claimedTask.status}
              </div>
            </div>
          ) : null}
        </section>

        <section id="workers" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Workers</div>
          <div className="mt-2 text-lg font-semibold">Registry snapshot</div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-border/60 bg-background/70 p-3">
              <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Online</div>
              <div className="mt-2 text-2xl font-semibold">{registry.online}</div>
            </div>
            <div className="rounded-2xl border border-border/60 bg-background/70 p-3">
              <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Stale</div>
              <div className="mt-2 text-2xl font-semibold">{registry.stale}</div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {registry.workerIds.slice(0, 8).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setWorkerId(id)}
                className="rounded-full bg-primary/10 px-3 py-1.5 text-xs text-primary transition hover:bg-primary/15"
                >
                  {id}
                </button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {activeRouter?.workerId ? (
              <Link
                href={`/workers/${encodeURIComponent(activeRouter.workerId)}`}
                className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open worker detail
              </Link>
            ) : null}
          </div>
        </section>
      </div>

      <div id="workspace" className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Workspace</div>
          <div className="mt-2 text-lg font-semibold">{activeWorkspace?.workspaceBound ? 'Bound' : 'Unbound'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {activeWorkspace?.current ?? 'No workspace summary loaded yet.'}
          </p>
          <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <dt>Resolved workspace</dt>
              <dd className="text-right text-foreground">{activeWorkspace?.resolvedWorkspaceId ?? 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Workspace mode</dt>
              <dd className="text-right text-foreground">{activeWorkspace?.workspaceMode ?? 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Project workspace</dt>
              <dd className="text-right text-foreground">{activeWorkspace?.projectWorkspaceId ?? 'None'}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Signals</div>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            {(activeRouter?.controls ?? []).slice(0, 5).map((control) => (
              <li key={control} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
                {control}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            {(activeRouter?.readyTaskIds ?? []).slice(0, 6).map((taskId) => (
              <span key={taskId} className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] text-primary">
                {taskId}
              </span>
            ))}
          </div>
        </section>
      </div>
    </ConsolePageShell>
  )
}
