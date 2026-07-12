import Link from 'next/link'

import { getV8FeatureFlags } from '@/config/v8-features'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { V8HeroPanel, V8SectionPanel, V8Shell } from '../v8-ui'
import { listProjectWorkspaceItems } from '@/server/project-workspace'
import { buildControlledSelfImprovementSnapshot } from '@/server/v8/self-improvement'

export const dynamic = 'force-dynamic'

export default async function V8ImprovementsPage() {
  const projects = await listProjectWorkspaceItems()
  const snapshot = buildControlledSelfImprovementSnapshot(projects)
  const projectHighlights = projects.slice(0, 4)
  const flags = getV8FeatureFlags()
  const controlState = flags.selfImprovement ? 'live' : 'controlled preview'

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP3"
        title="Controlled self-improvement"
        titleAccent="first POC"
        summary="This POC keeps the proposal → sandbox → eval → approval → canary → rollback loop on a read-only control surface. The engine can observe evidence and produce a deterministic decision trace, but it does not mutate production config, prompts, skills, or policies."
        primaryHref="/projects"
        primaryLabel="Open project workspace"
        secondaryHref="/management"
        secondaryLabel="Open management control plane"
        metrics={[
          { label: 'Projects', value: String(snapshot.liveSignals.projectCount), hint: 'observed workspaces' },
          { label: 'Eval', value: `${Math.round(snapshot.evaluation.candidateScore * 100)}%`, hint: 'candidate pass rate' },
          { label: 'Canary', value: `${snapshot.canary.trafficPercent}%`, hint: snapshot.canary.mode },
        ]}
        sideTitle="Guardrails"
        sideItems={[
          flags.selfImprovement ? 'Self-improvement flag is enabled for this workspace.' : 'Self-improvement flag is off by default.',
          snapshot.featureFlags.evaluation ? 'Evaluation flag is enabled.' : 'Evaluation remains off by default.',
          snapshot.featureFlags.canary ? 'Canary flag is enabled.' : 'Canary remains off by default.',
        ]}
        sideStats={[
          { label: 'Mode', value: controlState, hint: 'flag-gated control surface' },
          { label: 'Approval', value: snapshot.approval.decision, hint: snapshot.approval.reason },
          { label: 'Rollback', value: snapshot.rollback.status, hint: snapshot.rollback.result },
        ]}
      />

      <V8SectionPanel
        kicker="Flow"
        title="First POC trace"
        summary="The first loop stays deterministic and auditable. Every phase has an explicit evidence reference and a single controlled exit."
      >
        <div className="grid gap-4 lg:grid-cols-2">
          {snapshot.lineage.map((node) => (
            <Card key={node.phase} className="border-white/10 bg-white/5 text-slate-50">
              <CardHeader className="space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{node.phase}</div>
                    <CardTitle className="mt-1 text-lg">{node.status}</CardTitle>
                  </div>
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {node.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <CardDescription className="text-slate-300">{node.detail}</CardDescription>
                <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-xs text-slate-300">
                  Evidence: {node.evidenceRef}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Eval"
        title="Deterministic comparison"
        summary="The candidate is compared against a fixed baseline with a promptfoo-compatible JSONL report so the outcome stays reproducible."
      >
        <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5">
            <div className="grid gap-3 md:grid-cols-3">
              <Metric label="Baseline" value={formatScore(snapshot.evaluation.baselineScore)} />
              <Metric label="Candidate" value={formatScore(snapshot.evaluation.candidateScore)} />
              <Metric label="Regressions" value={String(snapshot.evaluation.regressionCount)} />
            </div>

            <div className="mt-5 overflow-hidden rounded-2xl border border-white/10">
              <table className="min-w-full divide-y divide-white/10 text-sm">
                <thead className="bg-black/20 text-left text-xs uppercase tracking-[0.18em] text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Input</th>
                    <th className="px-4 py-3 font-medium">Baseline</th>
                    <th className="px-4 py-3 font-medium">Candidate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-slate-200">
                  {snapshot.evaluation.cases.map((row) => {
                      return (
                        <tr key={row.input} className="align-top">
                          <td className="px-4 py-3 text-slate-100">{row.input}</td>
                          <td className="px-4 py-3 text-slate-300">{row.baselineOutput}</td>
                          <td className="px-4 py-3 text-slate-300">{row.candidateOutput}</td>
                        </tr>
                      )
                    })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-4">
            <Card className="border-white/10 bg-white/5 text-slate-50">
              <CardHeader>
                <CardTitle className="text-lg">Approval and canary</CardTitle>
                <CardDescription className="text-slate-300">
                  Approval stays human-reviewed. Canary only runs after the deterministic comparison passes.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-200">
                <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
                  Decision: <span className="font-semibold text-white">{snapshot.approval.decision}</span>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
                  Canary scope: <span className="font-semibold text-white">{snapshot.canary.scope}</span>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
                  Canary mode: <span className="font-semibold text-white">{snapshot.canary.mode}</span>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
                  Rollback rehearsal: <span className="font-semibold text-white">{snapshot.rollback.status}</span>
                </div>
              </CardContent>
            </Card>

            <Card className="border-white/10 bg-white/5 text-slate-50">
              <CardHeader>
                <CardTitle className="text-lg">Feature flags</CardTitle>
                <CardDescription className="text-slate-300">
                  The POC remains disabled by default and only becomes live when explicitly opted in.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-slate-200">
                {Object.entries(snapshot.featureFlags).map(([key, value]) => (
                  <div key={key} className="flex items-center justify-between rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
                    <span className="capitalize text-slate-300">{key}</span>
                    <Badge variant="outline" className="border-white/15 text-slate-200">
                      {value ? 'ON' : 'OFF'}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Evidence"
        title="Live workspace context"
        summary="The POC is grounded in the current workspace state so it can point back to live signals instead of invented examples."
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {projectHighlights.map((item) => (
            <Card key={item.project.id} className="border-white/10 bg-white/5 text-slate-50">
              <CardHeader className="space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle className="text-base">{item.project.name}</CardTitle>
                    <CardDescription className="text-slate-300">{item.project.goal}</CardDescription>
                  </div>
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {item.project.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-300">
                <div className="grid grid-cols-2 gap-2">
                  <MiniStat label="Tasks" value={`${item.taskCount}`} />
                  <MiniStat label="Approvals" value={`${item.pendingApprovalCount}`} />
                  <MiniStat label="Blocked" value={`${item.blockedTaskCount}`} />
                  <MiniStat label="Artifacts" value={`${item.artifactCount}`} />
                </div>
                <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Owner {item.project.ownerId}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Control"
        title="Read-only by default"
        summary="This route is the first POC surface for controlled self-improvement, but the control plane stays explicit and reversible."
      >
        <div className="flex flex-wrap gap-3">
          <Link href="/projects" className="rounded-full border border-white/10 bg-black/20 px-4 py-2 text-sm font-medium text-slate-100 transition hover:bg-white/10">
            Inspect projects
          </Link>
          <Link href="/management" className="rounded-full border border-white/10 bg-black/20 px-4 py-2 text-sm font-medium text-slate-100 transition hover:bg-white/10">
            Open governance controls
          </Link>
          <Link href="/v8/portfolio" className="rounded-full border border-white/10 bg-black/20 px-4 py-2 text-sm font-medium text-slate-100 transition hover:bg-white/10">
            Trace goal to portfolio
          </Link>
        </div>
      </V8SectionPanel>
    </V8Shell>
  )
}

function formatScore(score: number): string {
  return `${Math.round(score * 100)}%`
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-3">
      <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">{label}</div>
      <div className="mt-1 text-lg font-semibold text-white">{value}</div>
    </div>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
      <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">{label}</div>
      <div className="mt-1 text-base font-semibold text-white">{value}</div>
    </div>
  )
}
