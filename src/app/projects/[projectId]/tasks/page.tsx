import { notFound } from 'next/navigation'
import { ClipboardCheck, GitPullRequestArrow, ShieldCheck, TimerReset } from 'lucide-react'

import { ProjectTasksPanel } from '@/components/project-tasks-panel'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ProjectWorkspaceShell } from '@/components/project-workspace-shell'
import { ROADMAP_FIRST_SLICE_FIXTURE, ROADMAP_FIRST_SLICE_SCOPE, type TaskBoardColumn, type TaskBoardItem } from '@/shared/roadmap-domain-contracts'
import { toTaskBoardItem } from '@/server/roadmap-domain-projections'
import { getProjectWorkspaceHeader, listProjectWorkspaceTasks } from '@/server/project-workspace'

export const dynamic = 'force-dynamic'

export default async function ProjectTasksPage({
  params,
}: {
  params: Promise<{ projectId: string }>
}) {
  const { projectId } = await params
  const header = await getProjectWorkspaceHeader(projectId)
  if (!header) notFound()
  const tasks = await listProjectWorkspaceTasks(projectId)
  const boardItems = tasks.length > 0 ? tasks.map(toTaskBoardItem) : ROADMAP_FIRST_SLICE_FIXTURE.tasks

  return (
    <ProjectWorkspaceShell header={header} activeSection="tasks">
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="size-4 text-primary" />
            Task board control loop
          </CardTitle>
          <CardDescription>
            WP1 先用契约 fixture 和现有 ProjectTask 投影做 Kanban、详情入口和门禁状态；真实写路径继续保留在下方受控操作面板。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-3">
            <ContractMetric label="Slice" value={ROADMAP_FIRST_SLICE_SCOPE.route} />
            <ContractMetric label="Mode" value={tasks.length > 0 ? 'live projection' : 'contract fixture'} />
            <ContractMetric label="Deferred" value={`${ROADMAP_FIRST_SLICE_SCOPE.excludedCapabilities.length} gated`} />
          </div>
        </CardContent>
      </Card>

      <TaskBoardPreview items={boardItems} usingFixture={tasks.length === 0} />

      <div className="mt-4">
        <ProjectTasksPanel projectId={projectId} tasks={tasks} />
      </div>
    </ProjectWorkspaceShell>
  )
}

const BOARD_COLUMNS: Array<{ id: TaskBoardColumn; title: string; hint: string }> = [
  { id: 'backlog', title: 'Backlog', hint: 'needs scope' },
  { id: 'ready', title: 'Ready', hint: 'claimable' },
  { id: 'running', title: 'Running', hint: 'collect evidence' },
  { id: 'blocked', title: 'Blocked', hint: 'resolve dependency' },
  { id: 'review', title: 'Review', hint: 'human gate' },
  { id: 'done', title: 'Done', hint: 'archive evidence' },
  { id: 'failed', title: 'Failed', hint: 'recover or cancel' },
]

function ContractMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-background/80 px-3 py-2">
      <div className="text-[11px] font-medium uppercase text-muted-foreground">{label}</div>
      <div className="mt-1 truncate text-sm font-medium">{value}</div>
    </div>
  )
}

function TaskBoardPreview({ items, usingFixture }: { items: TaskBoardItem[]; usingFixture: boolean }) {
  const selected = items.find((item) => item.column === 'review') ?? items[0] ?? null

  return (
    <section className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="overflow-x-auto rounded-2xl border bg-card/70 p-3">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <div>
            <h2 className="text-sm font-medium">Contract Kanban</h2>
            <p className="text-xs text-muted-foreground">
              {usingFixture ? 'No live tasks yet; showing WP1 fixture.' : 'Showing live ProjectTask projection.'}
            </p>
          </div>
          <Badge variant={usingFixture ? 'outline' : 'secondary'}>{usingFixture ? 'mock-ready' : 'live'}</Badge>
        </div>
        <div className="grid min-w-[980px] grid-cols-7 gap-3">
          {BOARD_COLUMNS.map((column) => {
            const columnItems = items.filter((item) => item.column === column.id)
            return (
              <div key={column.id} className="min-h-72 rounded-xl border bg-background/70 p-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium uppercase text-foreground">{column.title}</div>
                    <div className="text-[11px] text-muted-foreground">{column.hint}</div>
                  </div>
                  <Badge variant="outline">{columnItems.length}</Badge>
                </div>
                <div className="mt-3 space-y-2">
                  {columnItems.length === 0 ? (
                    <div className="rounded-lg border border-dashed px-2 py-6 text-center text-[11px] text-muted-foreground">empty</div>
                  ) : (
                    columnItems.map((item) => <TaskBoardCard key={item.id} item={item} />)
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <aside className="rounded-2xl border bg-card/80 p-4">
        <div className="flex items-center gap-2">
          <GitPullRequestArrow className="size-4 text-primary" />
          <h2 className="text-sm font-medium">Detail drawer preview</h2>
        </div>
        {selected ? (
          <div className="mt-4 space-y-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge>{selected.status}</Badge>
                <Badge variant="outline">{selected.role}</Badge>
              </div>
              <h3 className="mt-2 text-base font-medium">{selected.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{selected.description ?? 'No description.'}</p>
            </div>
            <DetailBlock title="Next action" value={selected.nextAction} icon={<TimerReset className="size-4" />} />
            <DetailBlock
              title="Acceptance"
              value={selected.acceptanceCriteria.length > 0 ? selected.acceptanceCriteria.join(' · ') : 'No acceptance criteria.'}
              icon={<ShieldCheck className="size-4" />}
            />
            <div className="rounded-lg border bg-background/80 p-3">
              <div className="text-xs font-medium uppercase text-muted-foreground">Evidence</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {selected.evidence.length === 0 ? (
                  <span className="text-xs text-muted-foreground">No evidence yet.</span>
                ) : (
                  selected.evidence.map((evidence) => (
                    <Badge key={`${evidence.kind}-${evidence.id}`} variant="outline">
                      {evidence.kind}: {evidence.label ?? evidence.id}
                    </Badge>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">No task selected.</p>
        )}
      </aside>
    </section>
  )
}

function TaskBoardCard({ item }: { item: TaskBoardItem }) {
  return (
    <article className="rounded-lg border bg-card px-3 py-2 shadow-sm">
      <div className="grid gap-1.5">
        <Badge className="w-fit" variant={item.priority === 'high' || item.priority === 'urgent' ? 'default' : 'outline'}>
          {item.priority}
        </Badge>
        <h3 className="min-w-0 text-sm font-medium leading-snug">{item.title}</h3>
      </div>
      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.description ?? item.kind}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Badge variant="outline">{item.kind}</Badge>
        <Badge variant={item.reviewState === 'requested' ? 'secondary' : 'outline'}>{item.reviewState}</Badge>
      </div>
      {item.blocker ? <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-amber-800">{item.blocker.reason}</div> : null}
    </article>
  )
}

function DetailBlock({ title, value, icon }: { title: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="rounded-lg border bg-background/80 p-3">
      <div className="flex items-center gap-2 text-xs font-medium uppercase text-muted-foreground">
        {icon}
        {title}
      </div>
      <p className="mt-2 text-sm">{value}</p>
    </div>
  )
}
