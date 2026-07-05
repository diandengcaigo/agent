import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { runPaacStagingEvidenceLoop } from '@/server/paac-staging-evidence-loop'

type ProjectPageParams = {
  id: string
}

type StagingQuery = {
  releaseId?: string
  profile?: string
  stagingUrl?: string
  buildId?: string
}

export default async function ProjectStagingEvidenceLoopPage({
  params,
  searchParams,
}: {
  params?: Promise<ProjectPageParams>
  searchParams?: Promise<StagingQuery>
}) {
  const resolvedParams = params ? await params : { id: 'unknown' }
  const query = searchParams ? await searchParams : {}
  const projectId = resolvedParams.id
  const project = await getProject(projectId)

  if (!project) {
    return (
      <ConsolePageShell
        eyebrow="Projects"
        title={`Staging evidence not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Evidence', value: 'Missing', detail: 'No project context available.' },
          { label: 'Ready', value: 'No', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['staging evidence', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const run = await runPaacStagingEvidenceLoop({
    projectId,
    releaseId: query.releaseId?.trim() || `paac:${projectId}:staging`,
    deploymentProfile: normalizeProfile(query.profile),
    stagingUrl: query.stagingUrl?.trim() || undefined,
    buildId: query.buildId?.trim() || undefined,
  })

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} staging evidence`}
      description="Run the staging evidence loop for this project and inspect the readiness bundle."
      metrics={[
        { label: 'Release', value: run.releaseId, detail: run.summary },
        { label: 'Ready', value: run.readyToExecute ? 'Yes' : 'No', detail: run.current },
        { label: 'Checks', value: String(run.checks.length), detail: `${run.checks.filter((check) => check.passed).length} passed` },
        { label: 'Status', value: run.status, detail: run.stagingUrl ?? 'No staging URL supplied' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/staging-evidence-loop`, label: 'Staging evidence JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/release-run`, label: 'Open release run' },
        { href: `/projects/${encodeURIComponent(projectId)}/delivery-dossier`, label: 'Open delivery dossier' },
        { href: `/projects/${encodeURIComponent(projectId)}/quality-gate`, label: 'Open quality gate' },
        { href: `/projects/${encodeURIComponent(projectId)}/approvals`, label: 'Open approvals' },
        { href: `/projects/${encodeURIComponent(projectId)}/service-catalog`, label: 'Open service catalog' },
      ]}
      jumpLinks={[
        { href: '#readiness', label: 'Readiness' },
        { href: '#checks', label: 'Checks' },
      ]}
      chips={['staging evidence', 'qualification', 'provider smoke', 'project scoped']}
      note="This page keeps the staging gate visible per project, so the evidence loop can be checked before promotion."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="readiness" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Readiness</div>
          <div className="mt-2 text-lg font-semibold">{run.readyToExecute ? 'Ready' : 'Blocked'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{run.current}</p>
          <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <dt>Staging URL</dt>
              <dd className="text-right text-foreground">{run.stagingUrl ?? 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Build ID</dt>
              <dd className="text-right text-foreground">{run.buildId ?? 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Profile</dt>
              <dd className="text-right text-foreground">{run.deploymentProfile}</dd>
            </div>
          </dl>
        </section>

        <section id="checks" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Checks</div>
          <div className="mt-2 text-lg font-semibold">{run.checks.length} loop check(s)</div>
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

      <section className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Controls</div>
        <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
          <li className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
            Provide a staging URL to unlock the readiness path.
          </li>
          <li className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
            Keep qualification and provider smoke evidence green before treating the loop as executable.
          </li>
          <li className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
            Use the JSON route when another surface needs to assert the staging gate.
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
            href={`/projects/${encodeURIComponent(projectId)}/service-catalog`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open service catalog
          </Link>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/quality-gate`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open quality gate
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
