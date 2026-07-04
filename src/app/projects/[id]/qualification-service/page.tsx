import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { runPaacQualificationService } from '@/server/paac-qualification-service'

type ProjectPageParams = {
  id: string
}

type QualificationQuery = {
  releaseId?: string
  profile?: string
}

export default async function ProjectQualificationServicePage({
  params,
  searchParams,
}: {
  params?: Promise<ProjectPageParams>
  searchParams?: Promise<QualificationQuery>
}) {
  const resolvedParams = params ? await params : { id: 'unknown' }
  const query = searchParams ? await searchParams : {}
  const projectId = resolvedParams.id
  const project = await getProject(projectId)

  if (!project) {
    return (
      <ConsolePageShell
        eyebrow="Projects"
        title={`Qualification not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Qualification', value: 'Missing', detail: 'No project context available.' },
          { label: 'Acceptance', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['qualification', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const run = await runPaacQualificationService({
    projectId,
    releaseId: query.releaseId?.trim() || `paac:${projectId}:qualification`,
    deploymentProfile: normalizeProfile(query.profile),
  })

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} qualification`}
      description="Run the qualification service that gates enterprise acceptance and delivery readiness."
      metrics={[
        { label: 'Status', value: run.status, detail: run.summary },
        { label: 'Qualified', value: run.qualified ? 'Yes' : 'No', detail: run.current },
        { label: 'Checks', value: String(run.checks.length), detail: `${run.checks.filter((check) => check.passed).length} passed` },
        { label: 'Profile', value: run.deploymentProfile, detail: run.releaseId },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/qualification-service`, label: 'Qualification JSON' },
        { href: `/api/paac/provider-smoke-matrix`, label: 'Provider smoke matrix' },
        { href: `/api/paac/runtime-wiring-trial`, label: 'Runtime wiring trial' },
        { href: `/projects/${encodeURIComponent(projectId)}/enterprise-acceptance`, label: 'Open enterprise acceptance' },
        { href: `/projects/${encodeURIComponent(projectId)}/delivery-dossier`, label: 'Open delivery dossier' },
      ]}
      jumpLinks={[
        { href: '#summary', label: 'Summary' },
        { href: '#checks', label: 'Checks' },
        { href: '#provider-smoke', label: 'Provider smoke' },
      ]}
      chips={['qualification', 'acceptance', 'delivery dossier', 'provider smoke']}
      note="Qualification is the final pre-release gate that combines acceptance, dossier, and provider smoke evidence."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="summary" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Summary</div>
          <div className="mt-2 text-lg font-semibold">{run.status}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{run.current}</p>
          <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <dt>Release</dt>
              <dd className="text-right text-foreground">{run.releaseId}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Profile</dt>
              <dd className="text-right text-foreground">{run.deploymentProfile}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Evidence</dt>
              <dd className="text-right text-foreground">{run.evidenceBundle.length}</dd>
            </div>
          </dl>
        </section>

        <section id="checks" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Checks</div>
          <div className="mt-2 text-lg font-semibold">{run.checks.length} gate check(s)</div>
          <div className="mt-4 space-y-2">
            {run.checks.map((check) => (
              <article key={check.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm font-medium">{check.title}</div>
                  <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                    {check.passed ? 'PASS' : 'FAIL'}
                  </span>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">{check.domain}</div>
                <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                  {check.evidence.slice(0, 3).map((item) => (
                    <li key={item} className="rounded-xl border border-border/60 bg-background/70 px-2 py-1">
                      {item}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>
      </div>

      <section id="provider-smoke" className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Provider smoke matrix</div>
        <div className="mt-2 text-lg font-semibold">{run.providerSmokeMatrix.current}</div>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Missing environment variables are treated as an external readiness gate, not a code failure. Codex and Claude Code
          stay as explicit follow-up lanes instead of being folded into the generic provider gate.
        </p>
        <div className="mt-4 grid gap-2 md:grid-cols-2">
          {run.providerSmokeMatrix.rows.map((row) => (
            <article key={row.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-medium">{row.title}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{row.adapterName}</div>
                </div>
                <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                  {row.coverageStatus}
                </span>
              </div>
              <div className="mt-2 text-xs leading-5 text-muted-foreground">{row.current}</div>
              <div className="mt-2 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Next</div>
              <div className="mt-1 text-xs text-muted-foreground">{row.nextAction}</div>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Controls</div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/enterprise-acceptance`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open enterprise acceptance
          </Link>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/delivery-dossier`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open delivery dossier
          </Link>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/release-run`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open release run
          </Link>
        </div>
      </section>
    </ConsolePageShell>
  )
}

function normalizeProfile(value: string | undefined): 'team' | 'enterprise' | 'regulated' {
  if (value === 'team' || value === 'regulated') return value
  return 'enterprise'
}
