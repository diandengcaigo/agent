import { notFound } from 'next/navigation'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ProjectWorkspaceShell } from '@/components/project-workspace-shell'
import { getProjectWorkspaceHeader } from '@/server/project-workspace'

export const dynamic = 'force-dynamic'

export default async function ProjectArchitecturePage({
  params,
}: {
  params: Promise<{ projectId: string }>
}) {
  const { projectId } = await params
  const header = await getProjectWorkspaceHeader(projectId)
  if (!header) notFound()

  return (
    <ProjectWorkspaceShell header={header} activeSection="architecture">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader>
            <CardTitle>Current architecture</CardTitle>
            <CardDescription>把现有能力边界先说清楚，再往 Tool Router / EventStore / Recovery 扩。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <Block title="Domain" text="projects, tasks, approvals, events, artifacts and linked conversations are persisted in SQLite." />
            <Block title="Execution" text="task DAG, lease ownership and completion are already backed by project task rows." />
            <Block title="Audit" text="project events are append-only and can be replayed by project id." />
            <Block title="Artifacts" text="project artifacts remain conversation-scoped and can be versioned and exported." />
          </CardContent>
        </Card>

        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader>
            <CardTitle>Phase boundaries</CardTitle>
            <CardDescription>每个阶段先有明确的产品边界，再补实现细节。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {[
              ['Project Workspace', 'first-class entry point', 'done-ish'],
              ['Project / Task loop', 'state machine + DAG + lease', 'existing core'],
              ['Approval Center', 'human-readable approval queue', 'existing core'],
              ['EventStore / Replay', 'snapshot + replay + SSE', 'next slice'],
              ['Recovery', 'lease expiry + manual intervention', 'next slice'],
            ].map(([name, desc, tag]) => (
              <div key={name} className="rounded-xl border bg-background px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">{name}</span>
                  <Badge variant="outline">{tag}</Badge>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">{desc}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </ProjectWorkspaceShell>
  )
}

function Block({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-xl border bg-background p-3">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{title}</div>
      <p className="mt-1 leading-6">{text}</p>
    </div>
  )
}

