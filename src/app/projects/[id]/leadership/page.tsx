import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getLeadershipSummary } from '@/server/leadership-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectLeadershipPage({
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
        title={`Leadership not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Leadership', value: 'Missing', detail: 'No project context available.' },
          { label: 'Authority', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['leadership', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const leadership = await getLeadershipSummary(projectId)

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} leadership`}
      description="Review the project leadership stack, charter, and authority boundaries before launch."
      metrics={[
        { label: 'Status', value: leadership.status, detail: leadership.reason ?? leadership.nextStep },
        { label: 'Blockers', value: String(leadership.blockers.length), detail: leadership.blockers[0] ?? 'None' },
        { label: 'Decision ledger', value: leadership.decisionLedger.status, detail: leadership.decisionLedger.reason ?? 'Decision ledger ready' },
        { label: 'Authority', value: leadership.authority.status, detail: leadership.authority.reason ?? 'Authority boundary ready' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/leadership`, label: 'Leadership JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/team-domain`, label: 'Open team domain' },
        { href: `/projects/${encodeURIComponent(projectId)}/authority`, label: 'Open authority' },
      ]}
      jumpLinks={[
        { href: '#summary', label: 'Summary' },
        { href: '#charter', label: 'Team charter' },
        { href: '#authority', label: 'Authority' },
      ]}
      chips={['leadership', 'team charter', 'authority', 'decision ledger']}
      note="This page pulls the leadership readiness slice into one place so the project can expose its decision boundary before execution."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="summary" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Summary</div>
          <div className="mt-2 text-lg font-semibold">{leadership.status}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{leadership.nextStep}</p>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            {leadership.blockers.length > 0 ? (
              leadership.blockers.map((blocker) => (
                <li key={blocker} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
                  {blocker}
                </li>
              ))
            ) : (
              <li className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">No current blockers.</li>
            )}
          </ul>
        </section>

        <section id="charter" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Team charter</div>
          <div className="mt-2 text-lg font-semibold">{leadership.teamCharter?.teamName ?? 'Missing charter'}</div>
          <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <dt>Owner</dt>
              <dd className="text-right text-foreground">{leadership.teamCharter?.ownerId ?? 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Authority summary</dt>
              <dd className="max-w-[60%] text-right text-foreground">{leadership.teamCharter?.authoritySummary ?? 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Decision ledger</dt>
              <dd className="text-right text-foreground">{leadership.decisionLedger.status}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section id="authority" className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Authority</div>
        <div className="mt-2 text-lg font-semibold">{leadership.authority.status}</div>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{leadership.authority.reason ?? 'Authority boundaries are ready.'}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/authority`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open authority
          </Link>
          <Link
            href={`/projects/${encodeURIComponent(projectId)}/decision-ledger`}
            className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            Open decision ledger
          </Link>
        </div>
      </section>
    </ConsolePageShell>
  )
}
