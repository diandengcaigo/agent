import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getPaacWorkerNode, getPaacWorkerRegistrySnapshot } from '@/server/paac-worker-registry'

type WorkerPageParams = {
  workerId: string
}

export default async function WorkerDetailPage({
  params,
}: {
  params?: Promise<WorkerPageParams>
}) {
  const resolvedParams = params ? await params : { workerId: 'unknown' }
  const workerId = resolvedParams.workerId
  const [worker, snapshot] = await Promise.all([getPaacWorkerNode(workerId), getPaacWorkerRegistrySnapshot()])

  if (!worker) {
    return (
      <ConsolePageShell
        eyebrow="PAAC"
        title={`Worker not found · ${workerId}`}
        description="The requested worker node does not exist."
        metrics={[
          { label: 'Worker id', value: workerId, detail: 'Unknown worker' },
          { label: 'Registry', value: String(snapshot.summary.total), detail: snapshot.summary.current },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid worker id.' },
          { label: 'Capabilities', value: '0', detail: 'No worker context available.' },
        ]}
        actions={[{ href: '/console', label: 'Back to console', tone: 'primary' }]}
        chips={['worker detail', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No worker was found for <code className="rounded bg-muted px-1.5 py-0.5">{workerId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const stale = snapshot.summary.staleWorkerIds.includes(worker.id)

  return (
    <ConsolePageShell
      eyebrow="PAAC"
      title={worker.name}
      description="Inspect the worker node, its heartbeat, and routing state."
      metrics={[
        { label: 'Status', value: worker.status, detail: stale ? 'Heartbeat is stale' : 'Heartbeat is fresh enough for routing' },
        { label: 'Lease owner', value: worker.leaseOwner ?? 'None', detail: 'Current task or worker lease owner' },
        { label: 'Heartbeat', value: new Date(worker.heartbeatAt).toLocaleString(), detail: 'Last observed heartbeat' },
        { label: 'Registry', value: String(snapshot.summary.total), detail: snapshot.summary.current },
      ]}
      actions={[
        { href: '/console', label: 'Back to console', tone: 'primary' },
        { href: '/paac/workers', label: 'Open worker registry' },
        { href: '/management/paac', label: 'Open management surface' },
        { href: '/api/paac/workers', label: 'Registry JSON' },
      ]}
      jumpLinks={[
        { href: '#identity', label: 'Identity' },
        { href: '#routing', label: 'Routing' },
        { href: '#capabilities', label: 'Capabilities' },
      ]}
      chips={['worker detail', 'heartbeat', 'registry', 'routing']}
      note="This page is a read-only worker detail surface. Registration and heartbeat updates still live in the API layer."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="identity" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Identity</div>
          <dl className="mt-3 grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <dt>Worker id</dt>
              <dd className="text-right text-foreground">{worker.id}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Name</dt>
              <dd className="text-right text-foreground">{worker.name}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Created</dt>
              <dd className="text-right text-foreground">{new Date(worker.createdAt).toLocaleString()}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Updated</dt>
              <dd className="text-right text-foreground">{new Date(worker.updatedAt).toLocaleString()}</dd>
            </div>
          </dl>
        </section>

        <section id="routing" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Routing</div>
          <div className="mt-2 text-lg font-semibold">{worker.status}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {worker.leaseOwner ? `Currently leased to ${worker.leaseOwner}.` : 'No active lease owner is recorded.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/paac/workers?selected=${encodeURIComponent(worker.id)}`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open registry
            </Link>
            <Link
              href={`/paac/runs/latest/review`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Latest review
            </Link>
          </div>
        </section>
      </div>

      <section id="capabilities" className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Capabilities</div>
        <div className="mt-4 flex flex-wrap gap-2">
          {worker.capabilityTags.length > 0 ? (
            worker.capabilityTags.map((tag) => (
              <span key={tag} className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] text-primary">
                {tag}
              </span>
            ))
          ) : (
            <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] text-primary">No capability tags</span>
          )}
        </div>
      </section>
    </ConsolePageShell>
  )
}
