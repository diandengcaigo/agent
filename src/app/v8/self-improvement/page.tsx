import Link from 'next/link'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { V8HeroPanel, V8SectionPanel, V8Shell } from '../v8-ui'
import { listProjectWorkspaceItems } from '@/server/project-workspace'
import { ProjectLaunchPanel } from '../v8-write-panels'

export const dynamic = 'force-dynamic'

export default async function V8SelfImprovementPage() {
  const projects = await listProjectWorkspaceItems()
  const metrics = summarizeProjects(projects)
  const highlighted = projects.slice(0, 6)
  const projectSummaries = projects.map((item) => ({
    id: item.project.id,
    name: item.project.name,
    status: item.project.status,
    version: item.project.version,
  }))

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP3"
        title="Controlled self-improvement"
        titleAccent="is live"
        summary="Self-improvement now runs through live project approvals, recovery hooks, and audit history. The control surface is the existing project workspace and management queue."
        primaryHref="/projects"
        primaryLabel="Open project workspace"
        secondaryHref="/management"
        secondaryLabel="Open management control plane"
        metrics={[
          { label: 'Projects', value: String(metrics.projects), hint: 'live workspaces' },
          { label: 'Pending', value: String(metrics.pendingApprovals), hint: 'approval queue' },
          { label: 'Recovery', value: String(metrics.blockedTasks), hint: 'rollback / lease repair' },
        ]}
        sideTitle="Runtime gates"
        sideItems={[
          'Approval review is persisted in SQLite.',
          'Project events are append-only and replayable.',
          'Recovery actions can requeue or release expired work.',
        ]}
        sideStats={[
          { label: 'Surface', value: '/projects', hint: 'task / approval / recovery' },
          { label: 'Operator', value: '/management', hint: 'skills and approvals' },
          { label: 'Mode', value: 'validated', hint: 'evidence-backed' },
        ]}
      />

      <V8SectionPanel kicker="Actions" title="Start or extend a run" summary="This page can create a fresh project run and open the live control path immediately.">
        <ProjectLaunchPanel projects={projectSummaries} />
      </V8SectionPanel>

      <V8SectionPanel kicker="Control" title="What landed" summary="The self-improvement loop now uses the live project domain rather than a mock lane.">
        <div className="grid gap-4 md:grid-cols-3">
          <InfoCard title="Approval gate" detail="Requests are durable, optimistic-lock protected, and resolved from the project workspace." />
          <InfoCard title="Recovery gate" detail="Failed or expired work can be requeued and replayed through the recovery API." />
          <InfoCard title="Audit gate" detail="Events and outcomes remain queryable in the project history and audit views." />
        </div>
      </V8SectionPanel>

      <V8SectionPanel kicker="Live" title="Project workspaces" summary="Each project is a real self-improvement run with tasks, approvals, and recovery state.">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {highlighted.map((item) => (
            <Card key={item.project.id} className="border-white/10 bg-white/5 text-slate-50">
              <CardHeader className="space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg">{item.project.name}</CardTitle>
                    <CardDescription className="text-slate-300">{item.conversationTitle ?? 'Detached project workspace'}</CardDescription>
                  </div>
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {item.project.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <MiniStat label="Tasks" value={`${item.taskCount}`} />
                  <MiniStat label="Approvals" value={`${item.pendingApprovalCount}`} />
                  <MiniStat label="Events" value={`${item.eventCount}`} />
                  <MiniStat label="Artifacts" value={`${item.artifactCount}`} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/projects/${item.project.id}`} className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10">
                    Open project
                  </Link>
                  <Link href={`/projects/${item.project.id}/approvals`} className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10">
                    Approvals
                  </Link>
                  <Link href={`/projects/${item.project.id}/recovery`} className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10">
                    Recovery
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </V8SectionPanel>
    </V8Shell>
  )
}

function summarizeProjects(projects: Awaited<ReturnType<typeof listProjectWorkspaceItems>>) {
  return projects.reduce(
    (acc, item) => ({
      projects: acc.projects + 1,
      pendingApprovals: acc.pendingApprovals + item.pendingApprovalCount,
      blockedTasks: acc.blockedTasks + item.blockedTaskCount,
    }),
    { projects: 0, pendingApprovals: 0, blockedTasks: 0 },
  )
}

function InfoCard({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5">
      <div className="text-xs uppercase tracking-[0.24em] text-slate-400">{title}</div>
      <p className="mt-3 text-sm leading-6 text-slate-300">{detail}</p>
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
