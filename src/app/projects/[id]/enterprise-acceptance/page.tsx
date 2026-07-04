import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { acceptanceBlockers, runPaacEnterpriseAcceptance } from '@/server/paac-enterprise-acceptance'

type ProjectPageParams = {
  id: string
}

type EnterpriseQuery = {
  releaseId?: string
  profile?: string
}

export default async function ProjectEnterpriseAcceptancePage({
  params,
  searchParams,
}: {
  params?: Promise<ProjectPageParams>
  searchParams?: Promise<EnterpriseQuery>
}) {
  const resolvedParams = params ? await params : { id: 'unknown' }
  const query = searchParams ? await searchParams : {}
  const projectId = resolvedParams.id
  const project = await getProject(projectId)

  if (!project) {
    return (
      <ConsolePageShell
        eyebrow="Projects"
        title={`Enterprise acceptance not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Acceptance', value: 'Missing', detail: 'No project context available.' },
          { label: 'Checks', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['enterprise acceptance', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const run = await runPaacEnterpriseAcceptance({
    projectId,
    releaseId: query.releaseId?.trim() || `paac:${projectId}:acceptance`,
    deploymentProfile: normalizeProfile(query.profile),
  })

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} enterprise acceptance`}
      description="Review the release gate that decides whether a project is accepted for delivery."
      metrics={[
        { label: 'Status', value: run.passed ? 'Passed' : 'Blocked', detail: run.summary },
        { label: 'Checks', value: String(run.checks.length), detail: `${run.checks.filter((check) => check.passed).length} passed` },
        { label: 'Profile', value: run.deploymentProfile, detail: run.releaseId },
        { label: 'Blockers', value: String(acceptanceBlockers(run).length), detail: acceptanceBlockers(run)[0] ?? 'None' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/enterprise-acceptance`, label: 'Enterprise acceptance JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/qualification-service`, label: 'Open qualification' },
        { href: `/projects/${encodeURIComponent(projectId)}/delivery-dossier`, label: 'Open delivery dossier' },
      ]}
      jumpLinks={[
        { href: '#summary', label: 'Summary' },
        { href: '#checks', label: 'Checks' },
      ]}
      chips={['enterprise acceptance', 'release gate', 'delivery dossier', 'provider smoke']}
      note="This gate is the release approval surface that the qualification service builds on top of."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="summary" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Summary</div>
          <div className="mt-2 text-lg font-semibold">{run.passed ? 'Passed' : 'Blocked'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{run.summary}</p>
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
              <dt>Generated</dt>
              <dd className="text-right text-foreground">{new Date(run.generatedAt).toLocaleString()}</dd>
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

      <section className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Controls</div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/qualification-service`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open qualification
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

function normalizeProfile(value: string | undefined): 'team' | 'enterprise' | 'regulated' {
  if (value === 'team' || value === 'regulated') return value
  return 'enterprise'
}
