import { notFound } from 'next/navigation'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ProjectWorkspaceShell } from '@/components/project-workspace-shell'
import { getProjectWorkspaceHeader } from '@/server/project-workspace'

export const dynamic = 'force-dynamic'

export default async function ProjectRequirementsPage({
  params,
}: {
  params: Promise<{ projectId: string }>
}) {
  const { projectId } = await params
  const header = await getProjectWorkspaceHeader(projectId)
  if (!header) notFound()

  return (
    <ProjectWorkspaceShell header={header} activeSection="requirements">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader>
            <CardTitle>Requirements draft</CardTitle>
            <CardDescription>当前版本先把需求作为可读的项目契约页，而不是继续藏在聊天上下文里。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Section title="Goal">{header.project.goal}</Section>
            <Section title="Scope / technical preference">
              <p>这些信息当前先收口在项目创建向导生成的 goal document 里，避免和数据库字段漂移。</p>
            </Section>
            <div className="grid gap-3 md:grid-cols-2">
              <Info label="Autonomy" value={`Level ${header.project.autonomyLevel}`} />
              <Info label="Budget" value={budgetSummary(header.project.budgetTokens, header.project.budgetCostMicros)} />
              <Info label="Owner" value={header.project.ownerId} />
              <Info label="Primary conversation" value={header.conversation?.title ?? 'None'} />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader>
            <CardTitle>Acceptance contract</CardTitle>
            <CardDescription>把未来要补齐的能力提前写成可检验条目。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {[
              'Project can progress from draft to task ready.',
              'Task DAG is visible before execution.',
              'Pending approvals remain recoverable after refresh.',
              'Artifacts stay tied to a specific project conversation.',
              'Audit and recovery pages expose persisted rows, not UI-only state.',
            ].map((item) => (
              <div key={item} className="flex items-start gap-2 rounded-xl border bg-background px-3 py-2">
                <Badge variant="outline">check</Badge>
                <span>{item}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </ProjectWorkspaceShell>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-background p-3">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{title}</div>
      <div className="mt-2 whitespace-pre-wrap text-sm leading-6">{children}</div>
    </div>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-background p-3">
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-sm">{value}</div>
    </div>
  )
}

function budgetSummary(tokens: number | null, costMicros: number | null): string {
  const tokenPart = tokens === null ? 'No token budget' : `${tokens.toLocaleString('en-US')} tokens`
  const costPart = costMicros === null ? 'No cost budget' : `${costMicros.toLocaleString('en-US')} micros`
  return `${tokenPart} · ${costPart}`
}

