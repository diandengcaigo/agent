import Link from 'next/link'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getGraphRuntimeGateSnapshot } from '@/server/graph-runtime-gate-service'

import {
  RequestCheckpointReplayApprovalButton,
  RequestCheckpointReplayResumeApprovalButton,
  RequestGraphDraftReviewButton,
  SaveGraphDraftButton,
} from './graph-draft-actions'

export const dynamic = 'force-dynamic'

const statusVariant = {
  draft: 'outline',
  ready: 'secondary',
  running: 'default',
  waiting_human: 'secondary',
  complete: 'outline',
  failed: 'destructive',
} as const

const nodeStatusVariant = {
  pending: 'outline',
  running: 'default',
  waiting_human: 'secondary',
  blocked: 'destructive',
  complete: 'outline',
  failed: 'destructive',
} as const

export default async function AgentOpsGraphsPage() {
  const snapshot = await getGraphRuntimeGateSnapshot()

  return (
    <main className="min-h-screen overflow-y-auto bg-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
        <Card className="border-border/70 bg-card shadow-sm">
          <CardHeader className="gap-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <CardTitle className="text-xl">Graph Runtime Gate</CardTitle>
                <CardDescription className="mt-1">
                  Read-only graph drafts derived from existing project tasks, approvals, dependencies, and checkpoints.
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Link href="/autopilot">
                  <Button variant="outline" size="sm">Autopilot</Button>
                </Link>
                <Link href="/">
                  <Button variant="ghost" size="sm">Back</Button>
                </Link>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-4 lg:grid-cols-[repeat(8,minmax(0,1fr))] xl:grid-cols-[repeat(40,minmax(0,1fr))]">
              <Metric label="Graphs" value={snapshot.summary.graphs} />
              <Metric label="Nodes" value={snapshot.summary.nodes} />
              <Metric label="Human gates" value={snapshot.summary.waitingHuman} />
              <Metric label="Blocked" value={snapshot.summary.blocked} />
              <Metric label="Checkpoints" value={snapshot.summary.checkpoints} />
              <Metric label="Saved drafts" value={snapshot.summary.savedDrafts} />
              <Metric label="Draft reviews" value={snapshot.summary.draftReviews} />
              <Metric label="Compile ready" value={snapshot.summary.runtimePlanCompileReady} />
              <Metric label="Replay ready" value={snapshot.summary.checkpointReplayPreviewReady} />
              <Metric label="Replay requested" value={snapshot.summary.checkpointReplayApprovalRequested} />
              <Metric label="Replay approved" value={snapshot.summary.checkpointReplayApprovalApproved} />
              <Metric label="Replay blocked" value={snapshot.summary.checkpointReplayApprovalBlocked} />
              <Metric label="Exec candidates" value={snapshot.summary.checkpointReplayExecutionCandidateReady} />
              <Metric label="Exec blocked" value={snapshot.summary.checkpointReplayExecutionCandidateBlocked} />
              <Metric label="Dry-run ready" value={snapshot.summary.checkpointReplayDryRunReady} />
              <Metric label="Dry-run blocked" value={snapshot.summary.checkpointReplayDryRunBlocked} />
              <Metric label="Resume requested" value={snapshot.summary.checkpointReplayResumeApprovalRequested} />
              <Metric label="Resume approved" value={snapshot.summary.checkpointReplayResumeApprovalApproved} />
              <Metric label="Resume blocked" value={snapshot.summary.checkpointReplayResumeApprovalBlocked} />
              <Metric label="Resume gate" value={snapshot.summary.checkpointReplayResumeExecutionGateReady} />
              <Metric label="Gate blocked" value={snapshot.summary.checkpointReplayResumeExecutionGateBlocked} />
              <Metric label="Adapter spike" value={snapshot.summary.checkpointResumeAdapterSpikeReady} />
              <Metric label="Spike blocked" value={snapshot.summary.checkpointResumeAdapterSpikeBlocked} />
              <Metric label="Schema gate" value={snapshot.summary.checkpointResumeDecisionSchemaGateReady} />
              <Metric label="Schema blocked" value={snapshot.summary.checkpointResumeDecisionSchemaGateBlocked} />
              <Metric label="Write plan" value={snapshot.summary.checkpointResumeWritePlanReady} />
              <Metric label="Plan blocked" value={snapshot.summary.checkpointResumeWritePlanBlocked} />
              <Metric label="Exec dry-run" value={snapshot.summary.checkpointResumeExecutionDryRunReady} />
              <Metric label="Dry-run blocked" value={snapshot.summary.checkpointResumeExecutionDryRunBlocked} />
              <Metric label="Mutation ready" value={snapshot.summary.checkpointResumeMutationReady} />
              <Metric label="Mutation done" value={snapshot.summary.checkpointResumeMutationExecuted} />
              <Metric label="Verify ready" value={snapshot.summary.checkpointResumePostMutationVerifyReady} />
              <Metric label="Verify blocked" value={snapshot.summary.checkpointResumePostMutationVerifyBlocked} />
              <Metric label="Restore ready" value={snapshot.summary.checkpointResumeRestoreReadinessReady} />
              <Metric label="Restore blocked" value={snapshot.summary.checkpointResumeRestoreReadinessBlocked} />
              <Metric label="Plan ready" value={snapshot.summary.checkpointResumeRestoreExecutionPlanReady} />
              <Metric label="Plan blocked" value={snapshot.summary.checkpointResumeRestoreExecutionPlanBlocked} />
              <Metric label="Restore dry-run" value={snapshot.summary.checkpointResumeRestoreMutationDryRunReady} />
              <Metric label="Dry-run blocked" value={snapshot.summary.checkpointResumeRestoreMutationDryRunBlocked} />
              <Metric label="Restore mutation" value={snapshot.summary.checkpointResumeRestoreMutationReady} />
              <Metric label="Mutation blocked" value={snapshot.summary.checkpointResumeRestoreMutationBlocked} />
              <Metric label="Restore done" value={snapshot.summary.checkpointResumeRestoreMutationExecuted} />
              <Metric label="Restore verify" value={snapshot.summary.checkpointResumeRestorePostMutationVerifyReady} />
              <Metric label="Verify blocked" value={snapshot.summary.checkpointResumeRestorePostMutationVerifyBlocked} />
            </div>
          </CardHeader>
        </Card>

        {snapshot.graphs.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No graph drafts are currently visible.
            </CardContent>
          </Card>
        ) : (
          snapshot.graphs.map((graph) => (
            <Card key={graph.id} className="border-border/70 bg-card shadow-sm">
              <CardHeader className="gap-3">
                <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <CardTitle className="text-base">{graph.graphName}</CardTitle>
                    <CardDescription className="mt-1 font-mono text-[11px]">
                      {graph.projectId} / {graph.id}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant={statusVariant[graph.status]}>{graph.status}</Badge>
                    <Badge variant="outline">{graph.nodes.length} nodes</Badge>
                    <Badge variant="outline">{graph.edges.length} edges</Badge>
                    <Badge variant={graph.savedDraftCount > 0 ? 'secondary' : 'outline'}>
                      {graph.savedDraftCount} saved
                    </Badge>
                    <Badge variant={graph.draftReviewCount > 0 ? 'secondary' : 'outline'}>
                      {graph.draftReviewCount} reviews
                    </Badge>
                    <Badge variant={graph.runtimePlanCompileStatus === 'ready' ? 'secondary' : 'outline'}>
                      compile {graph.runtimePlanCompileStatus}
                    </Badge>
                    <Badge variant={graph.checkpointReplayPreviewStatus === 'ready' ? 'secondary' : 'outline'}>
                      replay {graph.checkpointReplayPreviewStatus}
                    </Badge>
                    <Badge variant={graph.checkpointReplayApprovalStatus === 'approved' ? 'secondary' : graph.checkpointReplayApprovalStatus === 'blocked' ? 'outline' : 'default'}>
                      replay approval {graph.checkpointReplayApprovalStatus}
                    </Badge>
                    <Badge variant={graph.checkpointReplayExecutionCandidateStatus === 'ready' ? 'secondary' : 'outline'}>
                      exec candidate {graph.checkpointReplayExecutionCandidateStatus}
                    </Badge>
                    <Badge variant={graph.checkpointReplayDryRunStatus === 'ready' ? 'secondary' : 'outline'}>
                      dry-run {graph.checkpointReplayDryRunStatus}
                    </Badge>
                    <Badge variant={graph.checkpointReplayResumeApprovalStatus === 'approved' ? 'secondary' : graph.checkpointReplayResumeApprovalStatus === 'blocked' ? 'outline' : 'default'}>
                      resume approval {graph.checkpointReplayResumeApprovalStatus}
                    </Badge>
                    <Badge variant={graph.checkpointReplayResumeExecutionGateStatus === 'ready' ? 'secondary' : 'outline'}>
                      resume gate {graph.checkpointReplayResumeExecutionGateStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeAdapterSpikeStatus === 'ready' ? 'secondary' : 'outline'}>
                      adapter spike {graph.checkpointResumeAdapterSpikeStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeDecisionSchemaGateStatus === 'ready' ? 'secondary' : 'outline'}>
                      schema gate {graph.checkpointResumeDecisionSchemaGateStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeWritePlanStatus === 'ready' ? 'secondary' : 'outline'}>
                      write plan {graph.checkpointResumeWritePlanStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeExecutionDryRunStatus === 'ready' ? 'secondary' : 'outline'}>
                      exec dry-run {graph.checkpointResumeExecutionDryRunStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeMutationStatus === 'executed' ? 'secondary' : 'outline'}>
                      mutation {graph.checkpointResumeMutationStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumePostMutationVerifyStatus === 'ready' ? 'secondary' : 'outline'}>
                      verify {graph.checkpointResumePostMutationVerifyStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeRestoreReadinessStatus === 'ready' ? 'secondary' : 'outline'}>
                      restore {graph.checkpointResumeRestoreReadinessStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeRestoreExecutionPlanStatus === 'ready' ? 'secondary' : 'outline'}>
                      restore plan {graph.checkpointResumeRestoreExecutionPlanStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeRestoreMutationDryRunStatus === 'ready' ? 'secondary' : 'outline'}>
                      restore dry-run {graph.checkpointResumeRestoreMutationDryRunStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeRestoreMutationStatus === 'executed' ? 'secondary' : 'outline'}>
                      restore mutation {graph.checkpointResumeRestoreMutationStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeRestorePostMutationVerifyStatus === 'ready' ? 'secondary' : 'outline'}>
                      restore verify {graph.checkpointResumeRestorePostMutationVerifyStatus}
                    </Badge>
                  </div>
                </div>
                <div className="grid gap-3 rounded-md border border-border/60 bg-muted/20 p-3 text-sm lg:grid-cols-[1fr_260px] lg:items-start">
                  <div>
                    <div className="text-[11px] uppercase text-muted-foreground">Next action</div>
                    <div className="mt-1 font-medium">{graph.nextAction}</div>
                    {graph.latestSavedAt ? (
                      <div className="mt-2 text-xs text-muted-foreground">
                        Latest saved: {new Date(graph.latestSavedAt).toLocaleString()} / {graph.latestSavedDraftEventId}
                      </div>
                    ) : null}
                    {graph.latestDraftReviewApprovalId ? (
                      <div className="mt-2 text-xs text-muted-foreground">
                        Latest review: {graph.latestDraftReviewStatus} / {graph.latestDraftReviewApprovalId}
                      </div>
                    ) : null}
                    <div className="mt-2 text-xs text-muted-foreground">
                      Runtime plan compile: {graph.runtimePlanCompileStatus}
                      {graph.runtimePlanCompileIssueCount > 0 ? ` / ${graph.runtimePlanCompileIssueCount} issues` : ''}
                      {graph.runtimePlanCompileApprovalId ? ` / ${graph.runtimePlanCompileApprovalId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint replay preview: {graph.checkpointReplayPreviewStatus}
                      {graph.checkpointReplayPreviewIssueCount > 0 ? ` / ${graph.checkpointReplayPreviewIssueCount} issues` : ''}
                      {graph.checkpointReplayPreviewCheckpointId ? ` / ${graph.checkpointReplayPreviewCheckpointId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Replay approval: {graph.checkpointReplayApprovalStatus}
                      {graph.checkpointReplayApprovalId ? ` / ${graph.checkpointReplayApprovalId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Replay execution candidate: {graph.checkpointReplayExecutionCandidateStatus}
                      {graph.checkpointReplayExecutionCandidateApprovalId ? ` / ${graph.checkpointReplayExecutionCandidateApprovalId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Replay dry-run: {graph.checkpointReplayDryRunStatus}
                      {graph.checkpointReplayDryRunIssueCount > 0 ? ` / ${graph.checkpointReplayDryRunIssueCount} issues` : ''}
                      {graph.checkpointReplayDryRunApprovalId ? ` / ${graph.checkpointReplayDryRunApprovalId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Replay resume approval: {graph.checkpointReplayResumeApprovalStatus}
                      {graph.checkpointReplayResumeApprovalId ? ` / ${graph.checkpointReplayResumeApprovalId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Replay resume execution gate: {graph.checkpointReplayResumeExecutionGateStatus}
                      {graph.checkpointReplayResumeExecutionApprovalId ? ` / ${graph.checkpointReplayResumeExecutionApprovalId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint resume adapter spike: {graph.checkpointResumeAdapterSpikeStatus}
                      {graph.checkpointResumeAdapterSpikeIssueCount > 0 ? ` / ${graph.checkpointResumeAdapterSpikeIssueCount} issues` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint resume decision schema gate: {graph.checkpointResumeDecisionSchemaGateStatus}
                      {graph.checkpointResumeDecisionSchemaGateIssueCount > 0 ? ` / ${graph.checkpointResumeDecisionSchemaGateIssueCount} issues` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint resume write plan: {graph.checkpointResumeWritePlanStatus}
                      {graph.checkpointResumeWritePlanIssueCount > 0 ? ` / ${graph.checkpointResumeWritePlanIssueCount} issues` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint resume execution dry-run: {graph.checkpointResumeExecutionDryRunStatus}
                      {graph.checkpointResumeExecutionDryRunIssueCount > 0 ? ` / ${graph.checkpointResumeExecutionDryRunIssueCount} issues` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint resume mutation adapter: {graph.checkpointResumeMutationStatus}
                      {graph.checkpointResumeMutationIssueCount > 0 ? ` / ${graph.checkpointResumeMutationIssueCount} issues` : ''}
                      {graph.checkpointResumeMutationDecisionId ? ` / ${graph.checkpointResumeMutationDecisionId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint resume post-mutation verify: {graph.checkpointResumePostMutationVerifyStatus}
                      {graph.checkpointResumePostMutationVerifyIssueCount > 0 ? ` / ${graph.checkpointResumePostMutationVerifyIssueCount} issues` : ''}
                      {graph.checkpointResumePostMutationVerifyAuditEventId ? ` / ${graph.checkpointResumePostMutationVerifyAuditEventId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint resume restore readiness: {graph.checkpointResumeRestoreReadinessStatus}
                      {graph.checkpointResumeRestoreReadinessIssueCount > 0 ? ` / ${graph.checkpointResumeRestoreReadinessIssueCount} issues` : ''}
                      {graph.checkpointResumeRestoreReadinessCheckpointId ? ` / ${graph.checkpointResumeRestoreReadinessCheckpointId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint resume restore execution plan: {graph.checkpointResumeRestoreExecutionPlanStatus}
                      {graph.checkpointResumeRestoreExecutionPlanIssueCount > 0 ? ` / ${graph.checkpointResumeRestoreExecutionPlanIssueCount} issues` : ''}
                      {graph.checkpointResumeRestoreExecutionPlanIdempotencyKey ? ` / ${graph.checkpointResumeRestoreExecutionPlanIdempotencyKey}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint resume restore mutation dry-run: {graph.checkpointResumeRestoreMutationDryRunStatus}
                      {graph.checkpointResumeRestoreMutationDryRunIssueCount > 0 ? ` / ${graph.checkpointResumeRestoreMutationDryRunIssueCount} issues` : ''}
                      {graph.checkpointResumeRestoreMutationDryRunIdempotencyKey ? ` / ${graph.checkpointResumeRestoreMutationDryRunIdempotencyKey}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint resume restore mutation adapter: {graph.checkpointResumeRestoreMutationStatus}
                      {graph.checkpointResumeRestoreMutationIssueCount > 0 ? ` / ${graph.checkpointResumeRestoreMutationIssueCount} issues` : ''}
                      {graph.checkpointResumeRestoreMutationAuditEventId ? ` / ${graph.checkpointResumeRestoreMutationAuditEventId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint resume restore post-mutation verify: {graph.checkpointResumeRestorePostMutationVerifyStatus}
                      {graph.checkpointResumeRestorePostMutationVerifyIssueCount > 0 ? ` / ${graph.checkpointResumeRestorePostMutationVerifyIssueCount} issues` : ''}
                      {graph.checkpointResumeRestorePostMutationVerifyAuditEventId ? ` / ${graph.checkpointResumeRestorePostMutationVerifyAuditEventId}` : ''}
                    </div>
                    {graph.blockedReason ? (
                      <div className="mt-2 text-xs text-destructive">{graph.blockedReason}</div>
                    ) : null}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                    <SaveGraphDraftButton projectId={graph.projectId} />
                    <RequestGraphDraftReviewButton projectId={graph.projectId} disabled={graph.savedDraftCount === 0} />
                    <RequestCheckpointReplayApprovalButton
                      projectId={graph.projectId}
                      checkpointId={graph.checkpointReplayPreviewCheckpointId}
                      disabled={graph.checkpointReplayPreviewStatus !== 'ready' || graph.checkpointReplayApprovalStatus === 'requested' || graph.checkpointReplayApprovalStatus === 'approved'}
                    />
                    <RequestCheckpointReplayResumeApprovalButton
                      projectId={graph.projectId}
                      approvalId={graph.checkpointReplayDryRunApprovalId}
                      disabled={graph.checkpointReplayDryRunStatus !== 'ready' || graph.checkpointReplayResumeApprovalStatus === 'requested' || graph.checkpointReplayResumeApprovalStatus === 'approved'}
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="grid gap-3 lg:grid-cols-[1fr_320px]">
                <div className="overflow-hidden rounded-md border border-border/60">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40 text-left text-[11px] uppercase text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 font-normal">Node</th>
                        <th className="px-3 py-2 font-normal">Type</th>
                        <th className="px-3 py-2 font-normal">Status</th>
                        <th className="px-3 py-2 font-normal">Detail</th>
                      </tr>
                    </thead>
                    <tbody>
                      {graph.nodes.map((node) => (
                        <tr key={node.id} className="border-t border-border/40">
                          <td className="px-3 py-2">
                            <div className="font-medium">{node.label}</div>
                            <div className="font-mono text-[10px] text-muted-foreground">{node.sourceId ?? node.source}</div>
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant="outline">{node.nodeType}</Badge>
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant={nodeStatusVariant[node.status]}>{node.status}</Badge>
                          </td>
                          <td className="px-3 py-2 text-xs text-muted-foreground">{node.detail}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="rounded-md border border-border/60 p-3 text-sm">
                  <div className="text-[11px] uppercase text-muted-foreground">Edges</div>
                  <div className="mt-2 grid gap-2">
                    {graph.edges.length === 0 ? (
                      <div className="text-xs text-muted-foreground">No graph edges are currently visible.</div>
                    ) : (
                      graph.edges.slice(0, 10).map((edge) => (
                        <div key={edge.id} className="rounded border border-border/50 bg-muted/20 p-2">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline">{edge.edgeType}</Badge>
                          </div>
                          <div className="mt-1 font-mono text-[10px] text-muted-foreground">
                            {edge.fromNodeId} &gt; {edge.toNodeId}
                          </div>
                          <div className="mt-1 text-xs">{edge.guard}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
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
