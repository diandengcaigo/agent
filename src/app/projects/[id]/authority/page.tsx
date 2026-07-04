import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getAuthoritySummary } from '@/server/authority-service'

type ProjectPageParams = {
  id: string
}

export default async function ProjectAuthorityPage({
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
        title={`Authority not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Authority', value: 'Missing', detail: 'No project context available.' },
          { label: 'Decisions', value: 'Missing', detail: 'No project context available.' },
          { label: 'Status', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['authority', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const authority = await getAuthoritySummary(projectId)

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} authority`}
      description="Inspect decision boundaries, escalation tiers, and authority exceptions for this project."
      metrics={[
        { label: 'Status', value: authority.status, detail: authority.reason ?? 'Authority boundary ready' },
        { label: 'Decisions', value: String(authority.totalDecisions), detail: `${authority.highRiskDecisions} high risk` },
        { label: 'Escalated', value: String(authority.escalatedDecisions), detail: `${authority.delegatedDecisions} delegated` },
        { label: 'Max tier', value: String(authority.maxEscalationTier), detail: 'Observed escalation ceiling' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/authority`, label: 'Authority JSON' },
        { href: `/projects/${encodeURIComponent(projectId)}/decision-ledger`, label: 'Open decision ledger' },
      ]}
      jumpLinks={[
        { href: '#policy', label: 'Policy' },
        { href: '#tiers', label: 'Tiers' },
        { href: '#exceptions', label: 'Exceptions' },
      ]}
      chips={['authority', 'escalation', 'decision ledger', 'policy']}
      note="This page exposes the escalation model that gates release decisions and high-risk approvals."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="policy" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Policy</div>
          <div className="mt-2 text-lg font-semibold">{authority.teamCharter?.teamName ?? 'No charter linked'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {authority.teamCharter?.authoritySummary ?? 'Authority summary unavailable.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/projects/${encodeURIComponent(projectId)}/team-charter`}
              className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open team charter
            </Link>
          </div>
        </section>

        <section id="tiers" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Tiers</div>
          <div className="mt-2 text-lg font-semibold">{authority.authorityTiers.length} tier bucket(s)</div>
          <div className="mt-4 space-y-2">
            {authority.authorityTiers.map((tier) => (
              <div key={tier.tier} className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2 text-sm">
                <div className="font-medium">Tier {tier.tier}</div>
                <div className="text-xs text-muted-foreground">{tier.owners.join(', ') || 'No owners recorded'}</div>
              </div>
            ))}
            {authority.authorityTiers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                No escalation tiers recorded yet.
              </div>
            ) : null}
          </div>
        </section>
      </div>

      <section id="exceptions" className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Exceptions</div>
        <div className="mt-2 text-lg font-semibold">{authority.exceptions.length} exception(s)</div>
        <div className="mt-4 space-y-2">
          {authority.exceptions.map((exception) => (
            <article key={exception.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="text-sm font-medium">{exception.title}</div>
                <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                  {exception.severity}
                </span>
              </div>
              <div className="mt-2 text-xs text-muted-foreground">{exception.reason}</div>
              <div className="mt-2 text-xs text-muted-foreground">{exception.resolution}</div>
            </article>
          ))}
          {authority.exceptions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
              No authority exceptions recorded yet.
            </div>
          ) : null}
        </div>
      </section>
    </ConsolePageShell>
  )
}
