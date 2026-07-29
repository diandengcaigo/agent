import { notFound } from 'next/navigation'
import { Boxes, ShieldCheck } from 'lucide-react'

import { ProjectWorkspaceShell } from '@/components/project-workspace-shell'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ProjectAgentGapPanel } from '@/components/project-agent-gap-panel'
import { getProjectCapabilityIndex, listProjectAgentGaps } from '@/server/project-capability-service'
import { getProjectWorkspaceHeader } from '@/server/project-workspace'

export const dynamic = 'force-dynamic'

export default async function ProjectCapabilitiesPage({
  params,
}: {
  params: Promise<{ projectId: string }>
}) {
  const { projectId } = await params
  const header = await getProjectWorkspaceHeader(projectId)
  if (!header) notFound()
  const [capabilityIndex, gaps] = await Promise.all([
    getProjectCapabilityIndex(projectId),
    listProjectAgentGaps(projectId),
  ])

  return (
    <ProjectWorkspaceShell header={header} activeSection="capabilities">
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Boxes className="size-4 text-primary" />
            Capability Index
          </CardTitle>
          <CardDescription>
            WP4 is read-only: it indexes Nuwa draft suggestions, registered tools, policy classification, and tool receipts without enabling automatic agent creation or tool generation.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-4">
          <Metric label="Registered tools" value={capabilityIndex.sourceSummary.toolCount} />
          <Metric label="Tool receipts" value={capabilityIndex.sourceSummary.invocationCount} />
          <Metric label="Draft suggestions" value={capabilityIndex.sourceSummary.draftCount} />
          <Metric label="Queue gaps" value={capabilityIndex.sourceSummary.gapCount} />
        </CardContent>
      </Card>

      <div className="mt-4">
        <ProjectAgentGapPanel projectId={projectId} initialGaps={gaps} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        {capabilityIndex.cards.map((card) => (
          <Card key={card.id} className="border-border/70 bg-card/95 shadow-sm">
            <CardHeader className="gap-2 border-b">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <CardTitle className="truncate text-base">{card.name}</CardTitle>
                  <CardDescription className="mt-1 line-clamp-2">{card.description}</CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline">{card.capabilityType}</Badge>
                  <Badge variant={card.confidence === 'high' ? 'default' : card.confidence === 'medium' ? 'secondary' : 'outline'}>{card.confidence}</Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 pt-4">
              <div className="rounded-xl border bg-background px-3 py-2 text-sm">
                <div className="flex items-center gap-2 text-xs font-medium uppercase text-muted-foreground">
                  <ShieldCheck className="size-4" />
                  Validation
                </div>
                <p className="mt-2">{card.validation}</p>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <ListBlock title="Stable inputs" items={card.stableInputs} empty="No stable inputs recorded." />
                <ListBlock title="Clear outputs" items={card.clearOutputs} empty="No clear outputs recorded." />
              </div>
              <div className="flex flex-wrap gap-2">
                {card.recurrenceEvidence.length === 0 ? (
                  <Badge variant="outline">no recurrence evidence</Badge>
                ) : (
                  card.recurrenceEvidence.map((evidence) => (
                    <Badge key={`${evidence.kind}:${evidence.id}`} variant="outline">
                      {evidence.kind}: {evidence.label ?? evidence.id}
                    </Badge>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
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

function ListBlock({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <div className="rounded-xl border bg-background px-3 py-2">
      <div className="text-[11px] font-medium uppercase text-muted-foreground">{title}</div>
      <div className="mt-2 flex flex-wrap gap-2">
        {items.length === 0 ? (
          <span className="text-xs text-muted-foreground">{empty}</span>
        ) : (
          items.map((item) => (
            <Badge key={item} variant="outline">
              {item}
            </Badge>
          ))
        )}
      </div>
    </div>
  )
}
