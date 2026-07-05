import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getPaacWorkerRegistrySnapshot } from '@/server/paac-worker-registry'

export default async function PaacWorkersPage() {
  const snapshot = await getPaacWorkerRegistrySnapshot()

  return (
    <ConsolePageShell
      eyebrow="PAAC"
      title="Worker registry"
      description="Registered worker nodes, heartbeats, and capability tags."
      metrics={[
        { label: 'Total workers', value: String(snapshot.summary.total), detail: snapshot.summary.current },
        { label: 'Online', value: String(snapshot.summary.online), detail: 'Heartbeat is fresh enough to route work.' },
        { label: 'Busy', value: String(snapshot.summary.busy), detail: 'Claimed or actively executing.' },
        { label: 'Stale', value: String(snapshot.summary.stale), detail: 'Heartbeat expired and should be refreshed.' },
      ]}
      actions={[
        { href: '/management/paac', label: 'Back to management', tone: 'primary' },
        { href: '/api/paac/workers', label: 'Registry JSON' },
        { href: '/api/paac/worker-router', label: 'Router JSON' },
      ]}
      jumpLinks={[
        { href: '/paac', label: 'Console' },
        { href: '/paac/runs/latest/review', label: 'Latest review' },
      ]}
      chips={['registry', 'heartbeat', 'capabilities']}
      note="This page is read-only on purpose. Registration and heartbeat are still handled by the API layer."
    >
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {snapshot.workers.length > 0 ? (
          snapshot.workers.map((worker) => (
            <article key={worker.id} className="rounded-[18px] border border-border/60 bg-background/70 p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold">{worker.name}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{worker.id}</div>
                </div>
                <span className="rounded-full border border-border/60 px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  {worker.status}
                </span>
              </div>
              <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
                <div className="flex items-center justify-between gap-3">
                  <dt>Lease owner</dt>
                  <dd className="text-right text-foreground">{worker.leaseOwner ?? 'None'}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt>Heartbeat</dt>
                  <dd className="text-right text-foreground">{new Date(worker.heartbeatAt).toLocaleString()}</dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href={`/workers/${encodeURIComponent(worker.id)}`}
                  className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Open detail
                </Link>
                {worker.capabilityTags.map((tag) => (
                  <span
                    key={`${worker.id}:${tag}`}
                    className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] text-primary"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </article>
          ))
        ) : (
          <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
            No workers are registered yet.
          </div>
        )}
      </div>
    </ConsolePageShell>
  )
}
