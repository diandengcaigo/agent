import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getServiceCatalogSummary } from '@/server/service-catalog-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectServiceCatalogPage({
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
        title={`Service catalog not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Services', value: 'Missing', detail: 'No project context available.' },
          { label: 'Bindings', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['service catalog', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const summary = await getServiceCatalogSummary(projectId)

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} service catalog`}
      description="Inspect service contracts and bindings that define cross-team dependencies for this project."
      metrics={[
        { label: 'Services', value: String(summary.totalServices), detail: summary.reason ?? 'Catalog summary' },
        { label: 'Bindings', value: String(summary.totalBindings), detail: `${summary.blockedBindings} blocked` },
        { label: 'Deprecated', value: String(summary.deprecatedServices), detail: 'Deprecated services in catalog' },
        { label: 'Status', value: summary.status, detail: summary.reason ?? 'Catalog ready' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/service-catalog`, label: 'Service catalog JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/release-run`, label: 'Open release run' },
        { href: `/projects/${encodeURIComponent(projectId)}/delivery-dossier`, label: 'Open delivery dossier' },
      ]}
      jumpLinks={[
        { href: '#services', label: 'Services' },
        { href: '#bindings', label: 'Bindings' },
      ]}
      chips={['service catalog', 'cross-team contracts', 'binding readiness', 'project scoped']}
      note="This page exposes the project-side contract map used to decide whether dependencies are ready for release."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="services" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Services</div>
          <div className="mt-2 text-lg font-semibold">{summary.services.length} registered service(s)</div>
          <div className="mt-4 space-y-2">
            {summary.services.length > 0 ? (
              summary.services.map((service) => (
                <article key={service.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-sm font-medium">{service.serviceName}</div>
                    <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                      {service.status}
                    </span>
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    {service.owningTeam} · {service.contractVersion} · {service.compatibilityWindow}
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">{service.contractSummary}</div>
                </article>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                No services registered yet.
              </div>
            )}
          </div>
        </section>

        <section id="bindings" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Bindings</div>
          <div className="mt-2 text-lg font-semibold">{summary.bindings.length} binding(s)</div>
          <div className="mt-4 space-y-2">
            {summary.bindings.length > 0 ? (
              summary.bindings.map((binding) => (
                <article key={binding.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-sm font-medium">{binding.providerServiceId}</div>
                    <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                      {binding.bindingStatus}
                    </span>
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    {binding.consumerProjectId} · {binding.consumerTeam}
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    version {binding.requiredVersion} · {binding.requiredCompatibilityWindow}
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    Version aligned: {binding.versionAligned ? 'yes' : 'no'} · Compatibility aligned: {binding.compatibilityAligned ? 'yes' : 'no'}
                  </div>
                </article>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                No bindings registered yet.
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Controls</div>
        <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
          <li className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
            Keep provider services versioned before adding consumer bindings.
          </li>
          <li className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
            Treat blocked bindings as a release signal, not just a documentation issue.
          </li>
          <li className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
            Use the JSON route to sync contract state with other release surfaces.
          </li>
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/release-run`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open release run
          </Link>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/delivery-dossier`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open delivery dossier
          </Link>
        </div>
      </section>
    </ConsolePageShell>
  )
}
