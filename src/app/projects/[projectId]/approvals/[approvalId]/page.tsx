import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createHash } from 'node:crypto'
import { eq } from 'drizzle-orm'

import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { ProjectWorkspaceShell } from '@/components/project-workspace-shell'
import { db, schema } from '@/db/client'
import { getProjectWorkspaceHeader } from '@/server/project-workspace'
import { getProjectApproval } from '@/server/paac-approval-service'
import { getProjectRecoverySnapshot, listProjectRecoveryHistory } from '@/server/project-recovery-service'

export const dynamic = 'force-dynamic'

export default async function ProjectApprovalDetailPage({
  params,
}: {
  params: Promise<{ projectId: string; approvalId: string }>
}) {
  const { projectId, approvalId } = await params
  const header = await getProjectWorkspaceHeader(projectId)
  if (!header) notFound()
  const [approval, snapshot, history] = await Promise.all([
    getProjectApproval(approvalId),
    getProjectRecoverySnapshot(projectId),
    listProjectRecoveryHistory(projectId),
  ])
  if (!approval || approval.projectId !== projectId) notFound()
  const linkedTask = approval.taskId
    ? await db.query.projectTasks.findFirst({
        where: eq(schema.projectTasks.id, approval.taskId),
      })
    : null
  const requestHash = stableHash(approval.request)
  const recoveryDecision = history.decisions[0] ?? null

  return (
    <ProjectWorkspaceShell header={header} activeSection="approvals">
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-xl">Approval detail</CardTitle>
            <Badge variant={approval.status === 'REQUESTED' ? 'default' : 'secondary'}>{approval.status}</Badge>
            <Badge variant="outline">{approval.riskLevel}</Badge>
          </div>
          <CardDescription>
            审批详情页保留请求、决策和版本信息，方便恢复时核对 requestHash 和最终处理结果。
          </CardDescription>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/projects/${projectId}/approvals`}
              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
            >
              Back to approvals
            </Link>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <section className="grid gap-3 md:grid-cols-2">
            <Meta label="Approval ID" value={approval.id} />
            <Meta label="Task ID" value={approval.taskId ?? 'none'} />
            <Meta label="Version" value={`v${approval.version}`} />
            <Meta label="Resolved by" value={approval.resolvedBy ?? 'n/a'} />
            <Meta label="Created" value={formatTime(approval.createdAt)} />
            <Meta label="Resolved" value={formatTime(approval.resolvedAt)} />
            <Meta label="Request hash" value={requestHash} />
            <Meta label="Project snapshot" value={`pending ${snapshot.approvalCounts.REQUESTED} · outbox ${snapshot.outboxCounts.pending}`} />
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-medium">Request</h3>
            <pre className="overflow-x-auto rounded-2xl border border-border/70 bg-background/70 p-4 text-xs leading-6">
              {JSON.stringify(approval.request, null, 2)}
            </pre>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-medium">Decision</h3>
            <div className="rounded-2xl border border-border/70 bg-background/70 p-4 text-sm">
              <p>Status: {approval.status}</p>
              <p>Reason: {approval.decisionReason ?? 'n/a'}</p>
              <p>Risk level: {approval.riskLevel}</p>
              <p>Request hash: {requestHash}</p>
              <p>Optimistic lock version: v{approval.version}</p>
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-medium">Recovery notes</h3>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl border border-border/70 bg-background/70 p-4 text-sm">
                <p className="font-medium">Linked task</p>
                <p className="mt-1 text-muted-foreground">
                  {linkedTask
                    ? `${linkedTask.title} · ${linkedTask.status} · lease ${linkedTask.leaseOwner ?? 'none'}`
                    : 'No task is bound to this approval.'}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Reopen the execution path from <Link href={`/projects/${projectId}/tasks`} className="underline">Tasks</Link> or the recovery center.
                </p>
              </div>
              <div className="rounded-2xl border border-border/70 bg-background/70 p-4 text-sm">
                <p className="font-medium">Recovery state</p>
                <p className="mt-1 text-muted-foreground">
                  Pending approvals stay persisted across refresh until resolved. The approval version is the optimistic lock gate.
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Latest recovery action:{' '}
                  {recoveryDecision
                    ? `${recoveryDecision.action} · ${recoveryDecision.status} · ${formatTime(recoveryDecision.createdAt)}`
                    : 'none'}
                </p>
              </div>
            </div>
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              <li>The request hash is derived from the persisted request payload and can be rechecked after refresh or restart.</li>
              <li>Task linkage can be used to reopen the affected execution path in the task and recovery pages.</li>
              <li>The audit page holds the corresponding event log and tool invocation ledger for the same project.</li>
            </ul>
          </section>
        </CardContent>
      </Card>
    </ProjectWorkspaceShell>
  )
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border/70 bg-background/70 p-3">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 break-all text-sm text-foreground">{value}</div>
    </div>
  )
}

function formatTime(value: number | null): string {
  if (!value) return 'n/a'
  return new Date(value).toLocaleString()
}

function stableHash(value: unknown): string {
  return createHash('sha256').update(stableStringify(value)).digest('hex')
}

function stableStringify(value: unknown): string {
  return JSON.stringify(normalizeJsonValue(value))
}

function normalizeJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => normalizeJsonValue(item))
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      a.localeCompare(b),
    )
    return Object.fromEntries(entries.map(([key, entry]) => [key, normalizeJsonValue(entry)]))
  }
  return value
}
