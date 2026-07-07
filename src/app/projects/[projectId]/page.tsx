import Link from 'next/link'
import { notFound } from 'next/navigation'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { ProjectWorkspaceShell } from '@/components/project-workspace-shell'
import { cn } from '@/lib/utils'
import { getProjectWorkspaceHeader, listProjectWorkspaceApprovals, listProjectWorkspaceEvents, listProjectWorkspaceTasks } from '@/server/project-workspace'
import { buildProjectExecutionPath } from '@/server/project-state-machine'

export const dynamic = 'force-dynamic'

export default async function ProjectOverviewPage({
  params,
}: {
  params: Promise<{ projectId: string }>
}) {
  const { projectId } = await params
  const header = await getProjectWorkspaceHeader(projectId)
  if (!header) notFound()

  const [tasks, approvals, events] = await Promise.all([
    listProjectWorkspaceTasks(projectId),
    listProjectWorkspaceApprovals(projectId),
    listProjectWorkspaceEvents(projectId),
  ])

  const statusSteps = buildProjectExecutionPath(header.project.status)

  return (
    <ProjectWorkspaceShell header={header} activeSection="overview">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader>
            <CardTitle>Current snapshot</CardTitle>
            <CardDescription>项目详情页把当前状态机、预算、最近事件和待处理项放在一起。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <SnapshotStat label="Status reason" value={header.project.statusReason ?? 'None'} />
              <SnapshotStat label="Autonomy" value={`Level ${header.project.autonomyLevel}`} />
              <SnapshotStat label="Spent tokens" value={formatNumber(header.project.spentTokens)} />
              <SnapshotStat label="Spent cost" value={formatNumber(header.project.spentCostMicros)} />
            </div>
            <div className="rounded-xl border bg-background p-3">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Execution path</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {statusSteps.map((step, index) => (
                  <div key={step.label} className="flex items-center gap-2">
                    <Badge variant={step.active ? 'default' : 'outline'}>{step.label}</Badge>
                    {index < statusSteps.length - 1 ? <span className="text-muted-foreground">→</span> : null}
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-xl border bg-background p-3 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">Linked conversation</p>
              <p className="mt-1">{header.conversation?.title ?? 'No linked conversation yet.'}</p>
              <p className="mt-1 text-xs">
                {header.conversation?.id ? `conversation ${header.conversation.id}` : 'Project is still detached from a conversation.'}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader>
            <CardTitle>Open items</CardTitle>
            <CardDescription>先看当前有多少任务、审批和事件在动。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <MiniLine label="Tasks" value={`${header.taskCount} total · ${header.readyTaskCount} ready · ${header.blockedTaskCount} blocked`} />
            <MiniLine label="Approvals" value={`${header.pendingApprovalCount} pending`} />
            <MiniLine label="Artifacts" value={`${header.artifactCount} linked to conversation`} />
            <MiniLine label="Latest event" value={header.latestEvent ? `#${header.latestEvent.eventOrdinal} · ${header.latestEvent.type}` : 'none'} />
            <div className="flex flex-wrap gap-2 pt-2">
              <Link href={`/projects/${projectId}/tasks`} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
                Open tasks
              </Link>
              <Link href={`/projects/${projectId}/approvals`} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
                Open approvals
              </Link>
              <Link href={`/projects/${projectId}/artifacts`} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
                Open artifacts
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="border-border/70 bg-card/95 shadow-sm xl:col-span-2">
          <CardHeader>
            <CardTitle>Recent tasks</CardTitle>
            <CardDescription>按更新时间排序，帮助你看到 DAG 最近怎么动的。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {tasks.length === 0 ? (
              <EmptyState>还没有任务。</EmptyState>
            ) : (
              tasks.slice(0, 5).map((task) => (
                <TaskRow key={task.id} task={task} />
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader>
            <CardTitle>Recent approvals</CardTitle>
            <CardDescription>当前审批队列的最新状态。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {approvals.length === 0 ? (
              <EmptyState>No approvals yet.</EmptyState>
            ) : (
              approvals.slice(0, 4).map((approval) => (
                <ApprovalRow key={approval.id} approval={approval} />
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4 border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle>Recent events</CardTitle>
          <CardDescription>项目事件以 append-only 方式记录，便于审计和恢复。</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {events.length === 0 ? (
            <EmptyState>No project events yet.</EmptyState>
          ) : (
            events.slice(0, 8).map((event) => <EventRow key={event.id} event={event} />)
          )}
        </CardContent>
      </Card>
    </ProjectWorkspaceShell>
  )
}

function SnapshotStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-background/80 px-3 py-2">
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-sm font-medium">{value}</div>
    </div>
  )
}

function MiniLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-background/80 px-3 py-2">
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-sm">{value}</div>
    </div>
  )
}

function TaskRow({ task }: { task: Awaited<ReturnType<typeof listProjectWorkspaceTasks>>[number] }) {
  return (
    <div className="rounded-xl border bg-background px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{task.title}</span>
        <Badge variant={task.status === 'READY' ? 'default' : task.status === 'COMPLETED' ? 'secondary' : 'outline'}>{task.status}</Badge>
      </div>
      <div className="mt-1 text-xs text-muted-foreground">
        {task.kind} · lease {task.leaseOwner ?? 'none'} · updated {new Date(task.updatedAt).toLocaleString()}
      </div>
    </div>
  )
}

function ApprovalRow({ approval }: { approval: Awaited<ReturnType<typeof listProjectWorkspaceApprovals>>[number] }) {
  return (
    <div className="rounded-xl border bg-background px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{approval.id}</span>
        <Badge variant={approval.status === 'REQUESTED' ? 'default' : 'secondary'}>{approval.status}</Badge>
      </div>
      <div className="mt-1 text-xs text-muted-foreground">
        {approval.riskLevel} · task {approval.taskId ?? 'none'}
      </div>
    </div>
  )
}

function EventRow({ event }: { event: Awaited<ReturnType<typeof listProjectWorkspaceEvents>>[number] }) {
  return (
    <div className="rounded-xl border bg-background px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">#{event.eventOrdinal}</span>
        <Badge variant="outline">{event.type}</Badge>
        <span className="text-xs text-muted-foreground">{event.actorType}</span>
      </div>
      <div className="mt-1 text-xs text-muted-foreground">
        {new Date(event.createdAt).toLocaleString()} · {event.actorId ?? 'system'}
      </div>
    </div>
  )
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-dashed px-4 py-6 text-sm text-muted-foreground">{children}</div>
}

function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return '0'
  return new Intl.NumberFormat('en-US').format(value)
}
