import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getProjectMemoryGovernanceSnapshot } from '@/server/memory-governance-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectMemoryGovernancePage({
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
        title={`Memory governance not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Governance', value: 'Missing', detail: 'No project context available.' },
          { label: 'Retrieval', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['memory governance', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const snapshot = await getProjectMemoryGovernanceSnapshot(projectId)

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} memory governance`}
      description="Inspect the governance status of stored memories and the retrieval order that uses them."
      metrics={[
        { label: 'Total', value: String(snapshot.summary.total), detail: `${snapshot.summary.active} active` },
        { label: 'Revoked', value: String(snapshot.summary.revoked), detail: `${snapshot.summary.expired} expired` },
        { label: 'Invalidated', value: String(snapshot.invalidatedMemoryIds.length), detail: snapshot.invalidatedMemoryIds[0] ?? 'None' },
        { label: 'Expiring soon', value: String(snapshot.expiringSoonMemoryIds.length), detail: snapshot.nextStep },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/memory-governance`, label: 'Memory governance JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/epistemic`, label: 'Open epistemic ledger' },
      ]}
      jumpLinks={[
        { href: '#summary', label: 'Summary' },
        { href: '#retrieval', label: 'Retrieval' },
      ]}
      chips={['memory governance', 'retrieval order', 'revoked', 'expiring soon']}
      note="Memory governance makes the retrieval policy explicit so old lessons do not silently outrank current evidence."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="summary" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Summary</div>
          <div className="mt-2 text-lg font-semibold">{snapshot.summary.active} active</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{snapshot.nextStep}</p>
        </section>

        <section id="retrieval" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Retrieval</div>
          <div className="mt-2 text-lg font-semibold">{snapshot.retrievalOrder.length} item(s)</div>
          <div className="mt-4 space-y-2">
            {snapshot.retrievalOrder.slice(0, 8).map((item) => (
              <article key={item.memory.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm font-medium">{item.memory.content}</div>
                  <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                    {item.status}
                  </span>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">{item.memory.type} · {item.memory.source}</div>
                {item.reason ? <div className="mt-2 text-xs text-muted-foreground">{item.reason}</div> : null}
              </article>
            ))}
          </div>
        </section>
      </div>

      <section className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Controls</div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={`/api/projects/${encodeURIComponent(projectId)}/memory-governance`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Memory governance JSON
          </Link>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/epistemic`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open epistemic ledger
          </Link>
        </div>
      </section>
    </ConsolePageShell>
  )
}
