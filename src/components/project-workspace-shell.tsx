import Link from 'next/link'

import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { ProjectWorkspaceHeader } from '@/server/project-workspace'
import { cn } from '@/lib/utils'

type SectionKey = 'overview' | 'requirements' | 'architecture' | 'tasks' | 'reviews' | 'capabilities' | 'memory' | 'approvals' | 'artifacts' | 'audit' | 'recovery'

const SECTIONS: Array<{ key: SectionKey; label: string; href: (projectId: string) => string }> = [
  { key: 'overview', label: 'Overview', href: (projectId) => `/projects/${projectId}` },
  { key: 'requirements', label: 'Requirements', href: (projectId) => `/projects/${projectId}/requirements` },
  { key: 'architecture', label: 'Architecture', href: (projectId) => `/projects/${projectId}/architecture` },
  { key: 'tasks', label: 'Tasks', href: (projectId) => `/projects/${projectId}/tasks` },
  { key: 'reviews', label: 'Reviews', href: (projectId) => `/projects/${projectId}/reviews` },
  { key: 'capabilities', label: 'Capabilities', href: (projectId) => `/projects/${projectId}/capabilities` },
  { key: 'memory', label: 'Memory', href: (projectId) => `/projects/${projectId}/memory` },
  { key: 'approvals', label: 'Approvals', href: (projectId) => `/projects/${projectId}/approvals` },
  { key: 'artifacts', label: 'Artifacts', href: (projectId) => `/projects/${projectId}/artifacts` },
  { key: 'audit', label: 'Audit', href: (projectId) => `/projects/${projectId}/audit` },
  { key: 'recovery', label: 'Recovery', href: (projectId) => `/projects/${projectId}/recovery` },
]

export function ProjectWorkspaceShell({
  header,
  activeSection,
  children,
}: {
  header: ProjectWorkspaceHeader
  activeSection: SectionKey
  children: React.ReactNode
}) {
  const { project } = header
  return (
    <main className="min-h-screen overflow-y-auto bg-gradient-to-b from-background via-muted/10 to-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader className="gap-3 border-b pb-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <CardTitle className="truncate text-xl">{project.name}</CardTitle>
                <CardDescription className="mt-1 line-clamp-2">
                  {project.goal}
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <StatusBadge status={project.status} />
                <Badge>v{project.version}</Badge>
                <Badge>{formatBudget(project.budgetTokens)} tokens</Badge>
                <Badge>{header.pendingApprovalCount} pending approvals</Badge>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              <Metric label="Tasks" value={header.taskCount} detail={`${header.readyTaskCount} ready · ${header.blockedTaskCount} blocked`} />
              <Metric label="Running" value={header.runningTaskCount} detail={`${header.eventCount} project events`} />
              <Metric label="Artifacts" value={header.artifactCount} detail={header.conversation?.title ?? 'No linked conversation'} />
              <Metric label="Updated" value={new Date(project.updatedAt).toLocaleDateString()} detail={header.latestEvent ? `Latest event #${header.latestEvent.eventOrdinal}` : 'No project events yet'} />
            </div>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/projects/${project.id}`}
                className={cn(buttonVariants({ variant: activeSection === 'overview' ? 'default' : 'outline', size: 'sm' }))}
              >
                Overview
              </Link>
              <Link
                href="/projects"
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
              >
                Back to projects
              </Link>
              {header.conversation ? (
                <Link
                  href={`/?conversation=${encodeURIComponent(header.conversation.id)}`}
                  className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                >
                  Open linked conversation
                </Link>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-2">
              {SECTIONS.map((section) => (
                <Link
                  key={section.key}
                  href={section.href(project.id)}
                  className={cn(
                    buttonVariants({ variant: activeSection === section.key ? 'default' : 'ghost', size: 'sm' }),
                    activeSection === section.key && 'shadow-sm',
                  )}
                >
                  {section.label}
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="pb-6">{children}</div>
      </div>
    </main>
  )
}

function Metric({ label, value, detail }: { label: string; value: number | string; detail: string }) {
  return (
    <div className="rounded-xl border bg-background/80 px-3 py-2">
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-semibold">{value}</div>
      <div className="mt-0.5 text-xs text-muted-foreground">{detail}</div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const tone =
    status === 'COMPLETED'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : status === 'FAILED' || status === 'TERMINATED'
        ? 'border-red-200 bg-red-50 text-red-700'
        : status === 'PAUSED'
          ? 'border-amber-200 bg-amber-50 text-amber-700'
          : 'border-sky-200 bg-sky-50 text-sky-700'
  return <span className={cn('rounded-full border px-2.5 py-1 text-xs font-medium', tone)}>{status}</span>
}

function Badge({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full border border-border bg-muted px-2.5 py-1 text-xs text-muted-foreground">{children}</span>
}

function formatBudget(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'No'
  return new Intl.NumberFormat('en-US').format(value)
}
