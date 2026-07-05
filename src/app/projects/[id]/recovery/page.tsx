import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { getProject } from '@/server/project-service'
import { getProjectSideEffectLedgerSummary } from '@/server/project-side-effect-ledger'
import { reconcileWorldState } from '@/server/world-state-service'
import { getWorkflowOwnershipGraph } from '@/server/workflow-ownership-service'
import { getProjectReadiness } from '@/server/readiness-service'

import { ProjectSideEffectLedgerPanel } from '../project-side-effect-ledger-panel'

type ProjectPageParams = {
  id: string
}

export default async function ProjectRecoveryPage({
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
        title={`Recovery not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'World state', value: 'Missing', detail: 'No project context available.' },
          { label: 'Ownership', value: 'Missing', detail: 'No project context available.' },
          { label: 'Readiness', value: 'Missing', detail: 'No recovery summary available.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['recovery center', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const [worldState, ownership, readiness] = await Promise.all([
    reconcileWorldState(projectId).catch(() => null),
    getWorkflowOwnershipGraph(projectId).catch(() => null),
    getProjectReadiness(projectId).catch(() => null),
  ])
  const sideEffectSummary = await getProjectSideEffectLedgerSummary(projectId).catch(() => null)

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} recovery`}
      description="Recovery center for drift, ownership takeover, and workspace repair."
      metrics={[
        { label: 'Reconciliation', value: worldState?.summary.reconciliationState ?? 'unknown', detail: worldState?.summary.driftedSubjects.join(', ') || 'No drifted subjects' },
        { label: 'Ownership', value: ownership?.summary.electionState ?? 'unknown', detail: ownership?.summary.riskScopes.join(', ') || 'No risk scopes' },
        { label: 'Readiness', value: readiness?.status ?? 'unknown', detail: readiness?.reason ?? 'Readiness snapshot unavailable' },
        { label: 'Recoverable', value: String(sideEffectSummary?.recoverableSideEffects.length ?? 0), detail: sideEffectSummary?.affectedFiles.join(', ') || 'No recoverable files' },
        { label: 'Project', value: project.name, detail: project.goal },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/projects/${encodeURIComponent(projectId)}/audit`, label: 'Open audit timeline' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/side-effects`, label: 'Side-effect JSON' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/world-state`, label: 'World state JSON' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/workflow-ownership`, label: 'Ownership JSON' },
      ]}
      jumpLinks={[
        { href: '#reconciliation', label: 'Reconciliation' },
        { href: '#ownership', label: 'Ownership' },
        { href: '#next-steps', label: 'Next steps' },
      ]}
      chips={['recovery center', 'world state', 'workflow ownership', 'repair']}
      note="This page pulls together the recovery signals that already exist in the repo so the P0 project surface has a visible recovery lane."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="reconciliation" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">World state</div>
          <div className="mt-2 text-lg font-semibold">{worldState?.summary.reconciliationState ?? 'unknown'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {worldState?.summary.driftedSubjects.length
              ? `Drifted subjects: ${worldState.summary.driftedSubjects.join(', ')}`
              : 'No drifted subjects reported by the reconciliation pass.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/api/projects/${encodeURIComponent(projectId)}/world-state`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Open world state JSON
            </Link>
            <Link href={`/projects/${encodeURIComponent(projectId)}/audit`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Open audit timeline
            </Link>
          </div>
        </section>

        <section id="ownership" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Workflow ownership</div>
          <div className="mt-2 text-lg font-semibold">{ownership?.summary.electionState ?? 'unknown'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {ownership?.summary.riskScopes.length
              ? `Risk scopes: ${ownership.summary.riskScopes.join(', ')}`
              : 'No risk scopes reported by the ownership graph.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/api/projects/${encodeURIComponent(projectId)}/workflow-ownership`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Open ownership JSON
            </Link>
            <Link href={`/projects/${encodeURIComponent(projectId)}/approvals`} className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Open approvals center
            </Link>
          </div>
        </section>
      </div>

      <div className="mt-4">
        <ProjectSideEffectLedgerPanel projectId={projectId} summary={sideEffectSummary} />
      </div>

      <section id="next-steps" className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Recovery steps</div>
        <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
          <li className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
            Reconcile world state drift before claiming work again.
          </li>
          <li className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
            Use workflow ownership takeover when the current owner is stale or contended.
          </li>
          <li className="rounded-2xl border border-border/60 bg-background/70 px-3 py-2">
            Keep the side-effect ledger visible when repairing the workspace or rerouting tasks.
          </li>
        </ul>
      </section>
    </ConsolePageShell>
  )
}
