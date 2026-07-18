import { ArrowRight, FolderKanban, Plus, Sparkles } from 'lucide-react'
import Link from 'next/link'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { listProjectWorkspaceItems } from '@/server/project-workspace'

export const dynamic = 'force-dynamic'

export default async function ProjectsPage() {
  const projects = await listProjectWorkspaceItems()

  return (
    <main className="min-h-screen overflow-y-auto bg-gradient-to-b from-background via-muted/10 to-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader className="gap-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <FolderKanban className="size-5 text-primary" />
                  Projects
                </CardTitle>
                <CardDescription className="mt-1">
                  把项目作为一等入口来管理创建、执行、审批、产物和恢复。
                </CardDescription>
              </div>
              <Link href="/" className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'shrink-0')}>
                Back to AgentHub
              </Link>
              <Link href="/projects/new" className={cn(buttonVariants({ variant: 'default', size: 'default' }), 'shrink-0')}>
                <Plus className="size-4" />
                New project
              </Link>
            </div>
            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              <Badge variant="secondary">{projects.length} projects</Badge>
              <Badge variant="outline">task DAG</Badge>
              <Badge variant="outline">approval center</Badge>
              <Badge variant="outline">recovery ready</Badge>
            </div>
          </CardHeader>
        </Card>

        {projects.length === 0 ? (
          <Card className="border-dashed border-border/60 bg-card/80">
            <CardContent className="flex flex-col items-start gap-3 p-6">
              <Sparkles className="size-5 text-primary" />
              <div>
                <h2 className="text-base font-medium">No projects yet</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  创建第一个项目，把计划、任务和审批从聊天附件里分离出来。
                </p>
              </div>
              <Link href="/projects/new" className={buttonVariants({ variant: 'default', size: 'default' })}>
                Create project
                <ArrowRight className="size-4" />
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {projects.map((item) => (
              <Card key={item.project.id} className="border-border/70 bg-card/95 shadow-sm">
                <CardHeader className="gap-2 border-b">
                  <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                      <CardTitle className="truncate text-lg">{item.project.name}</CardTitle>
                      <CardDescription className="mt-1 line-clamp-2">
                        {item.project.goal}
                      </CardDescription>
                    </div>
                    <Badge variant={projectStatusVariant(item.project.status)}>{item.project.status}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 pt-4">
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <MiniStat label="Tasks" value={item.taskCount} detail={`${item.readyTaskCount} ready`} />
                    <MiniStat label="Blocked" value={item.blockedTaskCount} detail={`${item.runningTaskCount} running`} />
                    <MiniStat label="Approvals" value={item.pendingApprovalCount} detail={`${item.eventCount} events`} />
                    <MiniStat label="Artifacts" value={item.artifactCount} detail={item.conversationTitle ?? 'No linked conversation'} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 text-xs text-muted-foreground">
                      Updated {new Date(item.project.updatedAt).toLocaleString()} · v{item.project.version}
                    </div>
                    <Link
                      href={`/projects/${item.project.id}`}
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      Open project
                      <ArrowRight className="size-4" />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}

function MiniStat({ label, value, detail }: { label: string; value: number; detail: string }) {
  return (
    <div className="rounded-xl border bg-background/80 px-3 py-2">
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
      <div className="mt-0.5 text-xs text-muted-foreground">{detail}</div>
    </div>
  )
}

function projectStatusVariant(status: string): 'default' | 'secondary' | 'outline' {
  if (status === 'COMPLETED') return 'secondary'
  if (status === 'FAILED' || status === 'TERMINATED') return 'outline'
  return 'default'
}
