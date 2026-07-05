import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Download, ExternalLink, Layers } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ProjectWorkspaceShell } from '@/components/project-workspace-shell'
import { ProjectReleaseManifestPanel } from '@/components/project-release-manifest-panel'
import { cn } from '@/lib/utils'
import { getProjectWorkspaceHeader, listProjectWorkspaceArtifacts } from '@/server/project-workspace'
import { listArtifactProvenance, listProjectReleaseManifests } from '@/server/artifact-provenance-service'

export const dynamic = 'force-dynamic'

export default async function ProjectArtifactsPage({
  params,
}: {
  params: Promise<{ projectId: string }>
}) {
  const { projectId } = await params
  const header = await getProjectWorkspaceHeader(projectId)
  if (!header) notFound()
  const [artifacts, manifests] = await Promise.all([
    listProjectWorkspaceArtifacts(projectId),
    listProjectReleaseManifests(projectId),
  ])

  const provenancePairs = await Promise.all(
    artifacts.map(async (artifact) => [artifact.id, await listArtifactProvenance(artifact.id)] as const),
  )
  const provenanceByArtifactId = new Map(provenancePairs.filter((entry) => entry[1] !== null))

  return (
    <ProjectWorkspaceShell header={header} activeSection="artifacts">
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Layers className="size-4 text-primary" />
            Project artifacts
          </CardTitle>
          <CardDescription>只展示当前项目关联 conversation 下的产物，并保留版本和导出路径。</CardDescription>
        </CardHeader>
      </Card>

      <div className="mt-4">
        <ProjectReleaseManifestPanel projectId={projectId} manifests={manifests} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        {artifacts.length === 0 ? (
          <Card className="border-dashed border-border/60 bg-card/80 xl:col-span-2">
            <CardContent className="p-6 text-sm text-muted-foreground">
              当前项目还没有关联产物。
            </CardContent>
          </Card>
        ) : (
          artifacts.map((artifact) => (
            <Card key={artifact.id} className="border-border/70 bg-card/95 shadow-sm">
              <CardHeader className="gap-2 border-b">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="truncate text-lg">{artifact.title}</CardTitle>
                    <CardDescription className="mt-1">
                      {artifact.type} · v{artifact.version} · {new Date(artifact.createdAt).toLocaleString()}
                    </CardDescription>
                  </div>
                  <Badge variant="outline">{artifact.type}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 pt-4">
                <div className="rounded-xl border bg-background px-3 py-2 text-sm text-muted-foreground">
                  parent {artifact.parentArtifactId ?? 'none'} · creator {artifact.createdByAgentId}
                </div>
                {provenanceByArtifactId.get(artifact.id) ? (
                  <div className="rounded-xl border bg-background px-3 py-2 text-xs text-muted-foreground">
                    provenance {provenanceByArtifactId.get(artifact.id)?.sourceKind} · run{' '}
                    {provenanceByArtifactId.get(artifact.id)?.runId ?? 'n/a'}
                  </div>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/api/artifacts/${artifact.id}/preview`}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                  >
                    <ExternalLink className="size-4" />
                    Preview
                  </Link>
                  <Link
                    href={`/api/artifacts/${artifact.id}/export`}
                    download
                    className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                  >
                    <Download className="size-4" />
                    Export
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </ProjectWorkspaceShell>
  )
}
