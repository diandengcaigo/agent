import Link from 'next/link'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { V8HeroPanel, V8SectionPanel, V8Shell } from '../v8-ui'
import { listProjectWorkspaceItems } from '@/server/project-workspace'
import { ProjectWorkspaceOpsPanel } from '../v8-write-panels'

export const dynamic = 'force-dynamic'

export default async function V8WorkspacePage() {
  const projects = await listProjectWorkspaceItems()
  const summary = summarize(projects)
  const spotlight = projects.slice(0, 4)
  const projectSummaries = projects.map((item) => ({
    id: item.project.id,
    name: item.project.name,
    status: item.project.status,
    version: item.project.version,
  }))

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP7"
        title="Human-agent workspace"
        titleAccent="is live"
        summary="The human-agent workspace is already operational in the project system: tasks, approvals, events, artifacts, and recovery are all visible in one place."
        primaryHref="/projects"
        primaryLabel="Open projects"
        secondaryHref="/management"
        secondaryLabel="Open management"
        metrics={[
          { label: 'Projects', value: String(summary.projects), hint: 'workspace roots' },
          { label: 'Tasks', value: String(summary.tasks), hint: 'active work graph' },
          { label: 'Approvals', value: String(summary.approvals), hint: 'pending reviews' },
        ]}
        sideTitle="Workspace lanes"
        sideItems={[
          'Project overview keeps the live snapshot visible.',
          'Approval queues stay separate from the conversation stream.',
          'Recovery and audit are first-class routes.',
        ]}
        sideStats={[
          { label: 'Route', value: '/projects', hint: 'workspace home' },
          { label: 'Review', value: '/projects/:id/approvals', hint: 'approval center' },
          { label: 'Recovery', value: '/projects/:id/recovery', hint: 'rollback path' },
        ]}
      />

      <V8SectionPanel kicker="Workspace" title="What users can do" summary="This surface is the actual operator-facing workspace, not a placeholder.">
        <div className="space-y-4">
          <ProjectWorkspaceOpsPanel projects={projectSummaries} />
          <div className="grid gap-4 md:grid-cols-3">
            <ActionCard title="Plan and execute" detail="Projects own the work graph, state machine, and budgets." href="/projects" />
            <ActionCard title="Review and approve" detail="Approvals are durable records with audit trace and optimistic locking." href="/projects" />
            <ActionCard title="Inspect and recover" detail="Events and recovery actions are queryable from the project surfaces." href="/projects" />
          </div>
        </div>
      </V8SectionPanel>

      <V8SectionPanel kicker="Projects" title="Live workspace snapshot" summary="The current project set is the visible runtime for human-agent collaboration.">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {spotlight.map((item) => (
            <Card key={item.project.id} className="border-white/10 bg-white/5 text-slate-50">
              <CardHeader className="space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg">{item.project.name}</CardTitle>
                    <CardDescription className="text-slate-300">{item.conversationTitle ?? 'No linked conversation'}</CardDescription>
                  </div>
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {item.project.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-300">
                <StatLine label="Tasks" value={`${item.taskCount}`} />
                <StatLine label="Ready" value={`${item.readyTaskCount}`} />
                <StatLine label="Blocked" value={`${item.blockedTaskCount}`} />
                <StatLine label="Artifacts" value={`${item.artifactCount}`} />
                <div className="flex flex-wrap gap-2 pt-2">
                  <Link href={`/projects/${item.project.id}`} className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10">
                    Open
                  </Link>
                  <Link href={`/projects/${item.project.id}/tasks`} className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10">
                    Tasks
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

function summarize(projects: Awaited<ReturnType<typeof listProjectWorkspaceItems>>) {
  return projects.reduce(
    (acc, item) => ({
      projects: acc.projects + 1,
      tasks: acc.tasks + item.taskCount,
      approvals: acc.approvals + item.pendingApprovalCount,
    }),
    { projects: 0, tasks: 0, approvals: 0 },
  )
}

function ActionCard({ title, detail, href }: { title: string; detail: string; href: string }) {
  return (
    <Link href={href} className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5 transition hover:-translate-y-1 hover:border-sky-300/25 hover:bg-white/8">
      <div className="text-xs uppercase tracking-[0.24em] text-slate-400">{title}</div>
      <p className="mt-3 text-sm leading-6 text-slate-300">{detail}</p>
    </Link>
  )
}

function StatLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
      <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">{label}</div>
      <div className="text-sm font-semibold text-white">{value}</div>
    </div>
  )
}
