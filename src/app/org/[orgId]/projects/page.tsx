import { ArrowRight, FolderKanban, Plus, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { db, schema } from '@/db/client'
import { desc, eq } from 'drizzle-orm'

export const dynamic = 'force-dynamic'

interface OrgProjectsPageProps {
  params: Promise<{ orgId: string }>
}

async function listOrgProjects(orgId: string) {
  return db.query.projects.findMany({
    where: eq(schema.projects.ownerId, orgId),
    orderBy: [desc(schema.projects.updatedAt)],
  })
}

async function getOrg(orgId: string) {
  // In a real app, this would query an orgs table.
  // For now, we treat org as a logical grouping via ownerId.
  const projects = await listOrgProjects(orgId)
  return {
    id: orgId,
    name: orgId === 'personal' ? 'Personal' : `Org ${orgId}`,
    projectCount: projects.length,
  }
}

export default async function OrgProjectsPage({ params }: OrgProjectsPageProps) {
  const { orgId } = await params

  const [org, projects] = await Promise.all([
    getOrg(orgId),
    listOrgProjects(orgId),
  ])

  if (!org) notFound()

  return (
    <main className="min-h-screen overflow-y-auto bg-gradient-to-b from-background via-muted/10 to-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        {/* Header card */}
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader className="gap-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <FolderKanban className="size-5 text-primary" />
                  {org.name} — Projects
                </CardTitle>
                <CardDescription className="mt-1">
                  按组织筛选项目，管理团队协作与任务执行。
                </CardDescription>
              </div>
              <Link
                href={`/org/${orgId}/projects/new`}
                className={cn(buttonVariants({ variant: 'default', size: 'default' }), 'shrink-0')}
              >
                <Plus className="size-4" />
                New project
              </Link>
            </div>
            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              <Badge variant="secondary">{org.projectCount} projects</Badge>
              <Badge variant="outline">org: {orgId}</Badge>
              <Badge variant="outline">team projects</Badge>
            </div>
          </CardHeader>
        </Card>

        {/* Empty state */}
        {projects.length === 0 ? (
          <Card className="border-dashed border-border/60 bg-card/80">
            <CardContent className="flex flex-col items-start gap-3 p-6">
              <Sparkles className="size-5 text-primary" />
              <div>
                <h2 className="text-base font-medium">还没有项目</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  此组织下还没有项目。创建一个新项目来开始协作。
                </p>
              </div>
              <Link
                href={`/org/${orgId}/projects/new`}
                className={buttonVariants({ variant: 'default', size: 'default' })}
              >
                Create project
                <ArrowRight className="size-4" />
              </Link>
            </CardContent>
          </Card>
        ) : (
          /* Project cards grid */
          <div className="grid gap-4 xl:grid-cols-2">
            {projects.map((project) => (
              <Card key={project.id} className="border-border/70 bg-card/95 shadow-sm">
                <CardHeader className="gap-2 border-b">
                  <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                      <CardTitle className="truncate text-lg">{project.name}</CardTitle>
                      <CardDescription className="mt-1 line-clamp-2">
                        {project.goal}
                      </CardDescription>
                    </div>
                    <Badge variant={projectStatusVariant(project.status)}>{project.status}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 pt-4">
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <MiniStat label="Status" value={project.status} detail={project.statusReason ?? '—'} />
                    <MiniStat label="Version" value={`v${project.version}`} detail={`Updated ${new Date(project.updatedAt).toLocaleDateString()}`} />
                    <MiniStat label="Owner" value={project.ownerId} detail={project.autonomyLevel === 1 ? 'Semi-auto' : 'Auto'} />
                    <MiniStat label="Budget" value={project.budgetTokens ? `${project.budgetTokens} tokens` : 'Unlimited'} detail={project.spentTokens ? `${project.spentTokens} used` : '—'} />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <Link
                      href={`/projects/${project.id}`}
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

function MiniStat({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return (
    <div className="rounded-xl border bg-background/80 px-3 py-2">
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-semibold tabular-nums">{value}</div>
      <div className="mt-0.5 text-xs text-muted-foreground">{detail}</div>
    </div>
  )
}

function projectStatusVariant(status: string): 'default' | 'secondary' | 'outline' {
  if (status === 'COMPLETED') return 'secondary'
  if (status === 'FAILED' || status === 'TERMINATED') return 'outline'
  return 'default'
}
