import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { runPaacReleaseRun } from '@/server/paac-release-run'

type ProjectPageParams = {
  id: string
}

export default async function ProjectReleaseRunPage({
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
        title={`Release run not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Release', value: 'Missing', detail: 'No project context available.' },
          { label: 'Checks', value: '0', detail: 'No release run evidence available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['release run', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const run = await runPaacReleaseRun({
    projectId,
    releaseId: `paac:${projectId}:release`,
    deploymentProfile: 'enterprise',
  })

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} release run`}
      description="Run enterprise acceptance and delivery dossier checks for this project release."
      metrics={[
        { label: 'Release', value: run.releaseId, detail: run.summary },
        { label: 'Checks', value: String(run.checks.length), detail: `${run.checks.filter((check) => check.passed).length} passed` },
        { label: 'Profile', value: run.deploymentProfile, detail: run.passed ? 'Release approved' : 'Release blocked' },
        { label: 'Status', value: run.passed ? 'Passed' : 'Blocked', detail: new Date(run.generatedAt).toLocaleString() },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/release-run`, label: 'Release run JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/qualification-service`, label: 'Open qualification service' },
        { href: `/api/paac/provider-smoke-matrix`, label: 'Provider smoke matrix' },
        { href: `/projects/${encodeURIComponent(projectId)}/diff-review`, label: 'Open diff review' },
        { href: `/projects/${encodeURIComponent(projectId)}/run-review`, label: 'Open run review' },
        { href: `/projects/${encodeURIComponent(projectId)}/quality-gate`, label: 'Open quality gate' },
        { href: `/projects/${encodeURIComponent(projectId)}/staging-evidence-loop`, label: 'Open staging evidence' },
        { href: `/projects/${encodeURIComponent(projectId)}/delivery-dossier`, label: 'Open delivery dossier' },
        { href: `/projects/${encodeURIComponent(projectId)}/approvals`, label: 'Open approvals' },
        { href: `/projects/${encodeURIComponent(projectId)}/task-results`, label: 'Open task results' },
      ]}
      jumpLinks={[
        { href: '#acceptance', label: 'Acceptance' },
        { href: '#dossier', label: 'Dossier' },
      ]}
      chips={['release run', 'enterprise acceptance', 'delivery dossier', 'publish gate']}
      note="This page is the project-side release gate: it mirrors the API release run result and keeps the final shipment decision visible."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="acceptance" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Enterprise acceptance</div>
          <div className="mt-2 text-lg font-semibold">{run.acceptanceRun.passed ? 'Passed' : 'Blocked'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{run.acceptanceRun.summary}</p>
          <div className="mt-4 space-y-2">
            {run.acceptanceRun.checks.map((check) => (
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

        <section id="dossier" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Delivery dossier</div>
          <div className="mt-2 text-lg font-semibold">{run.dossierRun.passed ? 'Passed' : 'Blocked'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{run.dossierRun.summary}</p>
          <div className="mt-4 space-y-2">
            {run.dossierRun.checks.map((check) => (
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
            Treat a failed acceptance or dossier check as a release blocker.
          </li>
          <li className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
            Keep the release run tied to the current project before promotion.
          </li>
          <li className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
            Use the JSON endpoint to automate release gate checks from other surfaces.
          </li>
        </ul>
        <div className="mt-4 rounded-2xl border border-dashed border-border/70 px-3 py-2 text-xs leading-5 text-muted-foreground">
          Provider smoke is intentionally checked in qualification, not in release run. That keeps the release surface about
          acceptance and dossier, while the provider lane split stays explicit on the qualification page.
        </div>
        <div className="mt-4 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Evidence</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {run.checks.flatMap((check) => check.evidence.slice(0, 2)).map((item) => (
            <span key={item} className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] text-primary">
              {item}
            </span>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/workspace`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open workspace
          </Link>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/worktrees`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open worktrees
          </Link>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/staging-evidence-loop`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Staging evidence
          </Link>
        </div>
      </section>
    </ConsolePageShell>
  )
}
