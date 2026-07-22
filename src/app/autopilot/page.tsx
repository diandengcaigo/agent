import Link from 'next/link'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getAutopilotActionGateSnapshot } from '@/server/autopilot-action-gate-service'
import { getAutopilotApprovalGateSnapshot } from '@/server/autopilot-approval-gate-service'
import { getAutopilotRecoveryExecutionSnapshot } from '@/server/autopilot-recovery-execution-service'
import { getAutopilotTriageSnapshot } from '@/server/autopilot-triage-service'

import { AutopilotApprovalButton } from './autopilot-approval-actions'
import { AutopilotRecoveryExecutionButton } from './autopilot-recovery-execution-actions'

export const dynamic = 'force-dynamic'

const riskVariant = {
  low: 'outline',
  medium: 'secondary',
  high: 'destructive',
} as const

export default async function AutopilotPage() {
  const autopilot = await getAutopilotTriageSnapshot()
  const actionGate = await getAutopilotActionGateSnapshot(autopilot)
  const approvalGate = await getAutopilotApprovalGateSnapshot()
  const recoveryExecution = await getAutopilotRecoveryExecutionSnapshot()

  return (
    <main className="min-h-screen overflow-y-auto bg-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
        <Card className="border-border/70 bg-card shadow-sm">
          <CardHeader className="gap-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <CardTitle className="text-xl">Autopilot Triage</CardTitle>
                <CardDescription className="mt-1">
                  Read-only failure queue for classifying recovery candidates before any automated repair is enabled.
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Link href="/workers/scheduler">
                  <Button variant="outline" size="sm">Runner Scheduler</Button>
                </Link>
                <Link href="/">
                  <Button variant="ghost" size="sm">Back</Button>
                </Link>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <Metric label="Issues" value={autopilot.summary.issues} />
              <Metric label="Low" value={autopilot.summary.lowRisk} />
              <Metric label="Medium" value={autopilot.summary.mediumRisk} />
              <Metric label="High" value={autopilot.summary.highRisk} />
              <Metric label="Manual" value={autopilot.summary.manualReview} />
              <Metric label="Eligible" value={autopilot.summary.automaticEligible} />
            </div>
          </CardHeader>
        </Card>

        <Card className="border-border/70 bg-card shadow-sm">
          <CardHeader className="gap-3">
            <div>
              <CardTitle className="text-lg">Action Gate</CardTitle>
              <CardDescription className="mt-1">
                Dry-run gate for mapping triage issues to recovery actions. This view does not execute writes.
              </CardDescription>
            </div>
            <div className="grid gap-2 sm:grid-cols-4">
              <Metric label="Candidates" value={actionGate.summary.candidates} />
              <Metric label="Dry-run" value={actionGate.summary.dryRunOnly} />
              <Metric label="Approval" value={actionGate.summary.requiresApproval} />
              <Metric label="Blocked" value={actionGate.summary.blocked} />
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 lg:grid-cols-2">
            {actionGate.candidates.length === 0 ? (
              <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground lg:col-span-2">
                No recovery action candidates are currently visible.
              </div>
            ) : (
              actionGate.candidates.slice(0, 6).map((candidate) => (
                <div key={candidate.id} className="rounded-md border border-border/60 bg-muted/20 p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{candidate.action}</Badge>
                    <Badge variant={riskVariant[candidate.risk]}>{candidate.risk}</Badge>
                    <Badge variant={candidate.gateDecision === 'blocked' ? 'destructive' : 'secondary'}>
                      {candidate.gateDecision}
                    </Badge>
                  </div>
                  <div className="mt-3 font-medium">{candidate.reason}</div>
                  <div className="mt-2 text-xs text-muted-foreground">{candidate.nextStep}</div>
                  <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                    <span>Side effect: {candidate.sideEffect}</span>
                    <span>Project: {candidate.projectId ?? 'not linked'}</span>
                    <span>Endpoint: {candidate.targetEndpoint ?? 'none'}</span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-border/70 bg-card shadow-sm">
          <CardHeader className="gap-3">
            <div>
              <CardTitle className="text-lg">Approval Write Gate</CardTitle>
              <CardDescription className="mt-1">
                Creates pending project approvals for recovery candidates. It does not execute the recovery action.
              </CardDescription>
            </div>
            <div className="grid gap-2 sm:grid-cols-4">
              <Metric label="Approval candidates" value={approvalGate.summary.candidates} />
              <Metric label="Requested" value={approvalGate.summary.alreadyRequested} />
              <Metric label="Creatable" value={approvalGate.summary.creatable} />
              <Metric label="Blocked" value={approvalGate.summary.blocked} />
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 lg:grid-cols-2">
            {approvalGate.items.length === 0 ? (
              <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground lg:col-span-2">
                No human-approval recovery candidates are currently visible.
              </div>
            ) : (
              approvalGate.items.slice(0, 6).map((item) => (
                <div key={item.candidate.id} className="rounded-md border border-border/60 bg-muted/20 p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{item.candidate.action}</Badge>
                    <Badge variant={riskVariant[item.candidate.risk]}>{item.candidate.risk}</Badge>
                    <Badge variant={item.canCreateApproval ? 'secondary' : 'outline'}>
                      {item.approvalStatus ?? (item.canCreateApproval ? 'ready' : 'blocked')}
                    </Badge>
                  </div>
                  <div className="mt-3 font-medium">{item.candidate.reason}</div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    {item.approvalId ? `Approval: ${item.approvalId}` : item.blockedReason ?? item.candidate.nextStep}
                  </div>
                  <div className="mt-3">
                    <AutopilotApprovalButton
                      candidateId={item.candidate.id}
                      disabled={!item.canCreateApproval}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-border/70 bg-card shadow-sm">
          <CardHeader className="gap-3">
            <div>
              <CardTitle className="text-lg">Recovery Execution Gate</CardTitle>
              <CardDescription className="mt-1">
                Manually executes approved Autopilot recovery approvals through the existing project recovery service.
              </CardDescription>
            </div>
            <div className="grid gap-2 sm:grid-cols-4">
              <Metric label="Recovery approvals" value={recoveryExecution.summary.approvals} />
              <Metric label="Executable" value={recoveryExecution.summary.executable} />
              <Metric label="Blocked" value={recoveryExecution.summary.blocked} />
              <Metric label="Executed" value={recoveryExecution.summary.alreadyExecuted} />
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 lg:grid-cols-2">
            {recoveryExecution.candidates.length === 0 ? (
              <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground lg:col-span-2">
                No Autopilot recovery approvals are currently visible.
              </div>
            ) : (
              recoveryExecution.candidates.slice(0, 6).map((candidate) => (
                <div key={candidate.approvalId} className="rounded-md border border-border/60 bg-muted/20 p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{candidate.action}</Badge>
                    <Badge variant={riskVariant[candidate.risk]}>{candidate.risk}</Badge>
                    <Badge variant={candidate.canExecute ? 'secondary' : candidate.approvalStatus === 'EXECUTED' ? 'outline' : 'destructive'}>
                      {candidate.approvalStatus}
                    </Badge>
                  </div>
                  <div className="mt-3 font-medium">{candidate.reason}</div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    {candidate.canExecute
                      ? `Approval ${candidate.approvalId} is approved and ready for manual execution.`
                      : candidate.blockedReason}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                    <span>Project: {candidate.projectId}</span>
                    <span>Task: {candidate.taskId ?? 'project-wide'}</span>
                    <span>Version: {candidate.approvalVersion}</span>
                  </div>
                  <div className="mt-3">
                    <AutopilotRecoveryExecutionButton
                      approvalId={candidate.approvalId}
                      expectedVersion={candidate.approvalVersion}
                      disabled={!candidate.canExecute}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <div className="grid gap-4">
          {autopilot.issues.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No failed, blocked, expired, or aborted work is currently visible.
              </CardContent>
            </Card>
          ) : (
            autopilot.issues.map((issue) => (
              <Card key={issue.id} className="border-border/70 bg-card shadow-sm">
                <CardHeader className="gap-2">
                  <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <CardTitle className="text-base">{issue.title}</CardTitle>
                      <CardDescription className="mt-1 font-mono text-[11px]">
                        {issue.source} / {issue.sourceId}
                      </CardDescription>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline">{issue.classification}</Badge>
                      <Badge variant={riskVariant[issue.risk]}>{issue.risk}</Badge>
                      <Badge variant="secondary">{issue.strategy}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-3 lg:grid-cols-[1fr_280px]">
                  <div className="rounded-md border border-border/60 bg-muted/20 p-3 text-sm">
                    <div className="text-[11px] uppercase text-muted-foreground">Next action</div>
                    <div className="mt-1 font-medium">{issue.nextAction}</div>
                    <div className="mt-3 text-[11px] text-muted-foreground">
                      Project: {issue.projectId ?? 'not linked'}
                    </div>
                  </div>
                  <div className="rounded-md border border-border/60 p-3 text-sm">
                    <div className="text-[11px] uppercase text-muted-foreground">Evidence</div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {issue.evidence.map((item) => (
                        <Badge key={`${item.kind}:${item.id}`} variant="outline" className="text-[10px]">
                          {item.label ?? item.id}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </main>
  )
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-border/60 bg-muted/20 px-3 py-2">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold tabular-nums">{value}</div>
    </div>
  )
}
