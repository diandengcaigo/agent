import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { runPaacDeliveryDossier } from '@/server/paac-delivery-dossier'

type ProjectPageParams = {
  id: string
}

export default async function ProjectDeliveryDossierPage({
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
        title={`Delivery dossier not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Dossier', value: 'Missing', detail: 'No project context available.' },
          { label: 'Checks', value: '0', detail: 'No delivery evidence available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['delivery dossier', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const run = await runPaacDeliveryDossier({
    projectId,
    releaseId: `paac:${projectId}:delivery`,
    deploymentProfile: 'enterprise',
  })

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} delivery dossier`}
      description="Review the documents and runtime evidence that support a project release."
      metrics={[
        { label: 'Dossier', value: run.releaseId, detail: run.summary },
        { label: 'Checks', value: String(run.checks.length), detail: `${run.checks.filter((check) => check.passed).length} passed` },
        { label: 'Profile', value: run.deploymentProfile, detail: run.passed ? 'Dossier approved' : 'Dossier blocked' },
        { label: 'Status', value: run.passed ? 'Passed' : 'Blocked', detail: new Date(run.generatedAt).toLocaleString() },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/delivery-dossier`, label: 'Delivery dossier JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/release-run`, label: 'Open release run' },
        { href: `/projects/${encodeURIComponent(projectId)}/diff-review`, label: 'Open diff review' },
        { href: `/projects/${encodeURIComponent(projectId)}/staging-evidence-loop`, label: 'Open staging evidence' },
        { href: `/projects/${encodeURIComponent(projectId)}/quality-gate`, label: 'Open quality gate' },
        { href: `/projects/${encodeURIComponent(projectId)}/approvals`, label: 'Open approvals' },
      ]}
      jumpLinks={[
        { href: '#checks', label: 'Checks' },
        { href: '#evidence', label: 'Evidence' },
      ]}
      chips={['delivery dossier', 'support pack', 'runbooks', 'release evidence']}
      note="This page exposes the same delivery dossier evidence used by release gating, so support and shipment readiness stay visible per project."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="checks" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Checks</div>
          <div className="mt-2 text-lg font-semibold">{run.passed ? 'Passed' : 'Blocked'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{run.summary}</p>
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

        <section id="evidence" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Evidence</div>
          <div className="mt-2 text-lg font-semibold">Delivery-ready proof points</div>
          <div className="mt-4 space-y-2">
            {run.checks.flatMap((check) => check.evidence.slice(0, 2)).map((item) => (
              <div key={item} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2 text-sm text-muted-foreground">
                {item}
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/worktrees`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open workspaces
            </Link>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/release-run`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open release run
          </Link>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/staging-evidence-loop`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open staging evidence
          </Link>
        </div>
      </section>
      </div>

      <section className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Controls</div>
        <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
          <li className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
            Keep the dossier updated before using release-run or other publish gates.
          </li>
          <li className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
            Use the linked runbooks and support pack docs as the concrete handover evidence.
          </li>
          <li className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
            Treat missing docs as a shipping blocker rather than a warning.
          </li>
        </ul>
      </section>
    </ConsolePageShell>
  )
}
