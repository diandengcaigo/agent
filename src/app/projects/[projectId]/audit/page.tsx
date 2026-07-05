import { notFound } from 'next/navigation'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ProjectEventReplay } from '@/components/project-event-replay'
import { ProjectWorkspaceShell } from '@/components/project-workspace-shell'
import { getProjectWorkspaceHeader, listProjectWorkspaceEvents } from '@/server/project-workspace'
import { listProjectEventOutbox } from '@/server/paac-event-service'
import { listToolInvocationsByProject } from '@/server/tool-invocation-service'

export const dynamic = 'force-dynamic'

export default async function ProjectAuditPage({
  params,
}: {
  params: Promise<{ projectId: string }>
}) {
  const { projectId } = await params
  const header = await getProjectWorkspaceHeader(projectId)
  if (!header) notFound()
  const [events, toolInvocations] = await Promise.all([
    listProjectWorkspaceEvents(projectId),
    listToolInvocationsByProject(projectId, 12),
  ])
  const outbox = await listProjectEventOutbox(projectId, 12)

  return (
    <ProjectWorkspaceShell header={header} activeSection="audit">
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle>Project event log</CardTitle>
          <CardDescription>按项目 scope 查看 append-only 事件，方便重建状态和排查回放问题。</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <ProjectEventReplay projectId={projectId} initialEvents={events} />
        </CardContent>
      </Card>
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle>Tool invocation ledger</CardTitle>
          <CardDescription>最近一次工具调用的风险、输入哈希、输出哈希与错误信息。</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {toolInvocations.length === 0 ? (
            <p className="text-sm text-muted-foreground">当前项目还没有记录到工具调用。</p>
          ) : (
            toolInvocations.map((invocation) => (
              <div
                key={invocation.id}
                className="rounded-2xl border border-border/70 bg-background/70 p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-foreground">{invocation.toolName}</span>
                  <Badge variant="secondary" className="capitalize">
                    {invocation.status}
                  </Badge>
                  <Badge variant="outline" className="capitalize">
                    {invocation.riskLevel}
                  </Badge>
                  {invocation.projectId ? <Badge variant="outline">project</Badge> : null}
                </div>
                <div className="mt-3 grid gap-2 text-xs text-muted-foreground md:grid-cols-2">
                  <div className="min-w-0 break-all">
                    <span className="font-medium text-foreground/80">run</span> {invocation.runId}
                  </div>
                  <div className="min-w-0 break-all">
                    <span className="font-medium text-foreground/80">agent</span> {invocation.agentId}
                  </div>
                  <div className="min-w-0 break-all">
                    <span className="font-medium text-foreground/80">input</span> {invocation.inputHash}
                  </div>
                  <div className="min-w-0 break-all">
                    <span className="font-medium text-foreground/80">output</span> {invocation.outputHash ?? 'n/a'}
                  </div>
                </div>
                {invocation.errorJson ? (
                  <pre className="mt-3 overflow-x-auto rounded-xl bg-destructive/10 p-3 text-xs text-destructive">
                    {JSON.stringify(invocation.errorJson, null, 2)}
                  </pre>
                ) : null}
              </div>
            ))
          )}
        </CardContent>
      </Card>
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle>Event outbox</CardTitle>
          <CardDescription>事件存储写入后进入的待派发队列，方便恢复和消费者重放。</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {outbox.length === 0 ? (
            <p className="text-sm text-muted-foreground">当前项目没有 outbox 记录。</p>
          ) : (
            <div className="max-h-[28rem] space-y-3 overflow-y-auto pr-1">
              {outbox.map((row) => (
                <div key={row.id} className="rounded-2xl border border-border/70 bg-background/70 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-foreground">{row.consumerKey}</span>
                    <Badge variant="secondary" className="capitalize">
                      {row.status}
                    </Badge>
                    <Badge variant="outline">ordinal {row.eventOrdinal}</Badge>
                  </div>
                  <div className="mt-3 grid gap-2 text-xs text-muted-foreground md:grid-cols-2">
                    <div className="min-w-0 break-all">
                      <span className="font-medium text-foreground/80">event</span> {row.eventId}
                    </div>
                    <div className="min-w-0 break-all">
                      <span className="font-medium text-foreground/80">available</span> {new Date(row.availableAt).toLocaleString()}
                    </div>
                  </div>
                  <pre className="mt-3 overflow-x-auto rounded-xl bg-muted/40 p-3 text-xs">
                    {JSON.stringify(row.payload, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </ProjectWorkspaceShell>
  )
}
