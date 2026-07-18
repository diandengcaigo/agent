import { notFound } from 'next/navigation'
import { GitBranch, Network } from 'lucide-react'

import { ProjectWorkspaceShell } from '@/components/project-workspace-shell'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getProjectMemoryGraph } from '@/server/project-memory-graph-service'
import { getProjectWorkspaceHeader } from '@/server/project-workspace'

export const dynamic = 'force-dynamic'

export default async function ProjectMemoryPage({
  params,
}: {
  params: Promise<{ projectId: string }>
}) {
  const { projectId } = await params
  const header = await getProjectWorkspaceHeader(projectId)
  if (!header) notFound()
  const graph = await getProjectMemoryGraph(projectId)

  return (
    <ProjectWorkspaceShell header={header} activeSection="memory">
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Network className="size-4 text-primary" />
            Project Memory Graph
          </CardTitle>
          <CardDescription>
            WP5 is project-scoped and read-only: facts are projected from project memories, tasks, events, and artifact provenance. Global inheritance stays explicit and disabled for project facts.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-4">
          <Metric label="Memory" value={graph.sourceSummary.memoryCount} />
          <Metric label="Tasks" value={graph.sourceSummary.taskCount} />
          <Metric label="Events" value={graph.sourceSummary.eventCount} />
          <Metric label="Artifacts" value={graph.sourceSummary.artifactCount} />
        </CardContent>
      </Card>

      <section className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-3 md:grid-cols-2">
          {graph.nodes.length === 0 ? (
            <Card className="border-dashed border-border/60 bg-card/80 md:col-span-2">
              <CardContent className="p-6 text-sm text-muted-foreground">No project memory graph nodes yet.</CardContent>
            </Card>
          ) : (
            graph.nodes.map((node) => (
              <Card key={node.id} className="border-border/70 bg-card/95 shadow-sm">
                <CardHeader className="gap-2 border-b">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="truncate text-base">{node.title}</CardTitle>
                      <CardDescription className="mt-1 line-clamp-2">{node.summary}</CardDescription>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline">{node.kind}</Badge>
                      <Badge variant={node.inheritedFromGlobal ? 'secondary' : 'default'}>{node.scope}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 pt-4">
                  <div className="text-sm text-muted-foreground">confidence {Math.round(node.confidence * 100)}% · updated {new Date(node.updatedAt).toLocaleString()}</div>
                  <div className="flex flex-wrap gap-2">
                    {node.sourceEvidence.length === 0 ? (
                      <Badge variant="outline">no source evidence</Badge>
                    ) : (
                      node.sourceEvidence.map((evidence) => (
                        <Badge key={`${evidence.kind}:${evidence.id}`} variant="outline">
                          {evidence.kind}: {evidence.label ?? evidence.id}
                        </Badge>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        <aside className="rounded-2xl border bg-card/80 p-4">
          <div className="flex items-center gap-2">
            <GitBranch className="size-4 text-primary" />
            <h2 className="text-sm font-medium">Projection edges</h2>
          </div>
          <div className="mt-4 space-y-2">
            {graph.edges.length === 0 ? (
              <div className="rounded-xl border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">No edges yet.</div>
            ) : (
              graph.edges.map((edge) => (
                <div key={edge.id} className="rounded-xl border bg-background px-3 py-2 text-xs">
                  <div className="font-medium">{edge.kind}</div>
                  <div className="mt-1 break-all text-muted-foreground">{edge.from} {'->'} {edge.to}</div>
                </div>
              ))
            )}
          </div>
        </aside>
      </section>
    </ProjectWorkspaceShell>
  )
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border bg-background/80 px-3 py-2">
      <div className="text-[11px] uppercase text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold">{value}</div>
    </div>
  )
}
