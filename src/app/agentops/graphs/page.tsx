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
              <Metric label="Checkpoint restore" value={snapshot.summary.checkpointResumeCheckpointRestoreAdapterReady} />
              <Metric label="Restore adapter blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreAdapterBlocked} />
              <Metric label="Post-adapter verify" value={snapshot.summary.checkpointResumeCheckpointRestorePostAdapterVerifyReady} />
              <Metric label="Post-adapter blocked" value={snapshot.summary.checkpointResumeCheckpointRestorePostAdapterVerifyBlocked} />
              <Metric label="Runtime ready" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeReadinessReady} />
              <Metric label="Runtime blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeReadinessBlocked} />
              <Metric label="Runtime plan" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeExecutionPlanReady} />
              <Metric label="Plan blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeExecutionPlanBlocked} />
              <Metric label="Runtime dry-run" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeDryRunReady} />
              <Metric label="Dry-run blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeDryRunBlocked} />
              <Metric label="Runtime planned" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeMutationExecuted} />
              <Metric label="Runtime plan blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeMutationBlocked} />
              <Metric label="Runtime verify" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimePostMutationVerifyReady} />
              <Metric label="Runtime verify blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimePostMutationVerifyBlocked} />
              <Metric label="Runtime exec gate" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeExecutionGateReady} />
              <Metric label="Runtime exec blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeExecutionGateBlocked} />
              <Metric label="Runtime dispatch dry-run" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeDispatchDryRunReady} />
              <Metric label="Dispatch dry-run blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeDispatchDryRunBlocked} />
              <Metric label="Dispatch approval" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeDispatchApprovalRequested} />
              <Metric label="Dispatch approved" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeDispatchApprovalApproved} />
              <Metric label="Dispatch approval blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeDispatchApprovalBlocked} />
              <Metric label="Dispatch intent ready" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeDispatchMutationReady} />
              <Metric label="Dispatch intent done" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeDispatchMutationExecuted} />
              <Metric label="Dispatch intent blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeDispatchMutationBlocked} />
              <Metric label="Post-dispatch verify" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyReady} />
              <Metric label="Post-dispatch blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyBlocked} />
              <Metric label="Runner dispatch gate" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateReady} />
              <Metric label="Runner dispatch blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateBlocked} />
              <Metric label="Runner handoff ready" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationReady} />
              <Metric label="Runner handoff done" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationExecuted} />
              <Metric label="Runner handoff blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationBlocked} />
              <Metric label="Runner exec ready" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionReady} />
              <Metric label="Runner exec done" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionExecuted} />
              <Metric label="Runner exec blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionBlocked} />
              <Metric label="Runner verify" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyReady} />
              <Metric label="Runner verify blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyBlocked} />
              <Metric label="Runner lifecycle" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyReady} />
              <Metric label="Runner lifecycle blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyBlocked} />
              <Metric label="Lifecycle plan" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanReady} />
              <Metric label="Lifecycle plan blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanBlocked} />
              <Metric label="Recovery approval" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalRequested} />
              <Metric label="Recovery approved" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalApproved} />
              <Metric label="Recovery plan ready" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanReady} />
              <Metric label="Recovery plan blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanBlocked} />
              <Metric label="Recovery dry-run" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunReady} />
              <Metric label="Recovery dry-run blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunBlocked} />
              <Metric label="Recovery intent" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationReady} />
              <Metric label="Recovery intent done" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationExecuted} />
              <Metric label="Recovery intent blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationBlocked} />
              <Metric label="Recovery verify" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyReady} />
              <Metric label="Recovery verify blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyBlocked} />
              <Metric label="Recovery retry plan" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanReady} />
              <Metric label="Recovery retry blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanBlocked} />
              <Metric label="Recovery retry dry-run" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunReady} />
              <Metric label="Retry dry-run blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunBlocked} />
              <Metric label="Recovery retry intent" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationReady} />
              <Metric label="Recovery retry done" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationExecuted} />
              <Metric label="Retry intent blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationBlocked} />
              <Metric label="Recovery retry verify" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyReady} />
              <Metric label="Retry verify blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyBlocked} />
              <Metric label="Recovery retry gate" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateReady} />
              <Metric label="Retry gate blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateBlocked} />
              <Metric label="Recovery retry exec" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterExecuted} />
              <Metric label="Retry exec ready" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterReady} />
              <Metric label="Retry post-verify" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyReady} />
              <Metric label="Retry post blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyBlocked} />
              <Metric label="Retry lifecycle" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyReady} />
              <Metric label="Retry lifecycle blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyBlocked} />
              <Metric label="Retry outcome plan" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanReady} />
              <Metric label="Retry outcome blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanBlocked} />
              <Metric label="Retry outcome requested" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalRequested} />
              <Metric label="Retry outcome approved" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalApproved} />
              <Metric label="Retry outcome approval blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalBlocked} />
              <Metric label="Retry outcome recovery exec" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanReady} />
              <Metric label="Retry outcome recovery blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanBlocked} />
              <Metric label="Retry outcome dry-run" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunReady} />
              <Metric label="Retry outcome dry-run blocked" value={snapshot.summary.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunBlocked} />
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
                    <Badge variant={graph.checkpointResumeCheckpointRestoreAdapterStatus === 'ready' ? 'secondary' : 'outline'}>
                      checkpoint restore {graph.checkpointResumeCheckpointRestoreAdapterStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestorePostAdapterVerifyStatus === 'ready' ? 'secondary' : 'outline'}>
                      post-adapter verify {graph.checkpointResumeCheckpointRestorePostAdapterVerifyStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeReadinessStatus === 'ready' ? 'secondary' : 'outline'}>
                      runtime readiness {graph.checkpointResumeCheckpointRestoreRuntimeReadinessStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeExecutionPlanStatus === 'ready' ? 'secondary' : 'outline'}>
                      runtime plan {graph.checkpointResumeCheckpointRestoreRuntimeExecutionPlanStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeDryRunStatus === 'ready' ? 'secondary' : 'outline'}>
                      runtime dry-run {graph.checkpointResumeCheckpointRestoreRuntimeDryRunStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeMutationStatus === 'executed' ? 'secondary' : 'outline'}>
                      runtime planned {graph.checkpointResumeCheckpointRestoreRuntimeMutationStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimePostMutationVerifyStatus === 'ready' ? 'secondary' : 'outline'}>
                      runtime verify {graph.checkpointResumeCheckpointRestoreRuntimePostMutationVerifyStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeExecutionGateStatus === 'ready' ? 'secondary' : 'outline'}>
                      runtime exec {graph.checkpointResumeCheckpointRestoreRuntimeExecutionGateStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeDispatchDryRunStatus === 'ready' ? 'secondary' : 'outline'}>
                      dispatch dry-run {graph.checkpointResumeCheckpointRestoreRuntimeDispatchDryRunStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeDispatchApprovalStatus === 'approved' ? 'secondary' : graph.checkpointResumeCheckpointRestoreRuntimeDispatchApprovalStatus === 'blocked' ? 'outline' : 'default'}>
                      dispatch approval {graph.checkpointResumeCheckpointRestoreRuntimeDispatchApprovalStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeDispatchMutationStatus === 'executed' ? 'secondary' : graph.checkpointResumeCheckpointRestoreRuntimeDispatchMutationStatus === 'ready' ? 'default' : 'outline'}>
                      dispatch intent {graph.checkpointResumeCheckpointRestoreRuntimeDispatchMutationStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyStatus === 'ready' ? 'secondary' : 'outline'}>
                      post-dispatch verify {graph.checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateStatus === 'ready' ? 'secondary' : 'outline'}>
                      runner dispatch gate {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationStatus === 'executed' ? 'secondary' : graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationStatus === 'ready' ? 'default' : 'outline'}>
                      runner handoff {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionStatus === 'executed' ? 'secondary' : graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionStatus === 'ready' ? 'default' : 'outline'}>
                      runner exec {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyStatus === 'ready' ? 'secondary' : 'outline'}>
                      runner verify {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyStatus === 'ready' ? 'secondary' : 'outline'}>
                      runner lifecycle {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanStatus === 'ready' ? 'secondary' : 'outline'}>
                      lifecycle plan {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalStatus === 'approved' ? 'secondary' : graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalStatus === 'requested' ? 'default' : 'outline'}>
                      recovery approval {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanStatus === 'ready' ? 'secondary' : 'outline'}>
                      recovery execution plan {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunStatus === 'ready' ? 'secondary' : 'outline'}>
                      recovery dry-run {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationStatus === 'executed' ? 'secondary' : graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationStatus === 'ready' ? 'default' : 'outline'}>
                      recovery intent {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyStatus === 'ready' ? 'secondary' : 'outline'}>
                      recovery verify {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanStatus === 'ready' ? 'secondary' : 'outline'}>
                      recovery retry plan {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunStatus === 'ready' ? 'secondary' : 'outline'}>
                      recovery retry dry-run {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationStatus === 'executed' ? 'secondary' : graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationStatus === 'ready' ? 'default' : 'outline'}>
                      recovery retry intent {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyStatus === 'ready' ? 'secondary' : 'outline'}>
                      recovery retry verify {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateStatus === 'ready' ? 'secondary' : 'outline'}>
                      recovery retry gate {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterStatus === 'executed' ? 'secondary' : graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterStatus === 'ready' ? 'default' : 'outline'}>
                      recovery retry exec {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyStatus === 'ready' ? 'secondary' : 'outline'}>
                      recovery retry post-verify {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyStatus === 'ready' ? 'secondary' : 'outline'}>
                      recovery retry lifecycle {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanStatus === 'ready' ? 'secondary' : 'outline'}>
                      recovery retry outcome {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalStatus === 'approved' ? 'secondary' : graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalStatus === 'requested' ? 'default' : 'outline'}>
                      recovery retry outcome approval {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanStatus === 'ready' ? 'secondary' : 'outline'}>
                      recovery retry outcome exec {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanStatus}
                    </Badge>
                    <Badge variant={graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunStatus === 'ready' ? 'secondary' : 'outline'}>
                      recovery retry outcome dry-run {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunStatus}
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
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint resume checkpoint restore adapter: {graph.checkpointResumeCheckpointRestoreAdapterStatus}
                      {graph.checkpointResumeCheckpointRestoreAdapterIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreAdapterIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreAdapterCheckpointId ? ` / ${graph.checkpointResumeCheckpointRestoreAdapterCheckpointId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore post-adapter verify: {graph.checkpointResumeCheckpointRestorePostAdapterVerifyStatus}
                      {graph.checkpointResumeCheckpointRestorePostAdapterVerifyIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestorePostAdapterVerifyIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestorePostAdapterVerifyAuditEventId ? ` / ${graph.checkpointResumeCheckpointRestorePostAdapterVerifyAuditEventId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime readiness: {graph.checkpointResumeCheckpointRestoreRuntimeReadinessStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeReadinessIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeReadinessIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeReadinessCheckpointId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeReadinessCheckpointId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime execution plan: {graph.checkpointResumeCheckpointRestoreRuntimeExecutionPlanStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeExecutionPlanIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeExecutionPlanIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeExecutionPlanIdempotencyKey ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeExecutionPlanIdempotencyKey}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime dry-run: {graph.checkpointResumeCheckpointRestoreRuntimeDryRunStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeDryRunIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeDryRunIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeDryRunIdempotencyKey ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeDryRunIdempotencyKey}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime planned: {graph.checkpointResumeCheckpointRestoreRuntimeMutationStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeMutationIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeMutationIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeMutationAuditEventId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeMutationAuditEventId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime verify: {graph.checkpointResumeCheckpointRestoreRuntimePostMutationVerifyStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimePostMutationVerifyIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimePostMutationVerifyIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimePostMutationVerifyAuditEventId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimePostMutationVerifyAuditEventId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime execution gate: {graph.checkpointResumeCheckpointRestoreRuntimeExecutionGateStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeExecutionGateIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeExecutionGateIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeExecutionGateAuditEventId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeExecutionGateAuditEventId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime dispatch dry-run: {graph.checkpointResumeCheckpointRestoreRuntimeDispatchDryRunStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeDispatchDryRunIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeDispatchDryRunIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeDispatchDryRunIdempotencyKey ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeDispatchDryRunIdempotencyKey}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime dispatch approval: {graph.checkpointResumeCheckpointRestoreRuntimeDispatchApprovalStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeDispatchApprovalId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeDispatchApprovalId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime dispatch intent: {graph.checkpointResumeCheckpointRestoreRuntimeDispatchMutationStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeDispatchMutationIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeDispatchMutationIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeDispatchMutationAuditEventId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeDispatchMutationAuditEventId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime post-dispatch verify: {graph.checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyAuditEventId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimePostDispatchVerifyAuditEventId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner dispatch gate: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateAgentId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateAgentId}` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateConversationId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateConversationId}` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateTriggerMessageId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchGateTriggerMessageId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner dispatch mutation: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationAuditEventId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchMutationAuditEventId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner dispatch execution: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionAuditEventId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionAuditEventId}` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionRunId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchExecutionRunId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner post-execution verify: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyAuditEventId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyAuditEventId}` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyRunId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerDispatchPostExecutionVerifyRunId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle completion verify: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyRunId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyRunId}` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyRunStatus ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyRunStatus}` : ''}
                      {` / messages ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyOutputMessageCount}`}
                      {` / artifacts ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyOutputArtifactCount}`}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleCompletionVerifyRecoveryRequired ? ' / recovery required' : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery plan: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanIssueCount} issues` : ''}
                      {` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanKind}`}
                      {` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanRecommendedAction}`}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPlanRecoveryRequired ? ' / recovery required' : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery approval: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryApprovalId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery execution plan: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanIdempotencyKey ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryExecutionPlanIdempotencyKey}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery mutation dry-run: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunIdempotencyKey ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationDryRunIdempotencyKey}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery mutation: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationAuditEventId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryMutationAuditEventId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery post-mutation verify: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyAuditEventId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryPostMutationVerifyAuditEventId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery retry execution plan: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanIdempotencyKey ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionPlanIdempotencyKey}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery retry mutation dry-run: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunIdempotencyKey ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationDryRunIdempotencyKey}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery retry mutation: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationAuditEventId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryMutationAuditEventId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery retry post-mutation verify: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyAuditEventId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostMutationVerifyAuditEventId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery retry execution gate: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateAuditEventId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionGateAuditEventId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery retry execution adapter: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterAuditEventId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterAuditEventId}` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterRunId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryExecutionAdapterRunId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery retry post-execution verify: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyAuditEventId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyAuditEventId}` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyRunId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryPostExecutionVerifyRunId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery retry lifecycle completion verify: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyRunId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyRunId}` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyRunStatus ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyRunStatus}` : ''}
                      {` / messages ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyOutputMessageCount}`}
                      {` / artifacts ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyOutputArtifactCount}`}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryLifecycleCompletionVerifyRecoveryRequired ? ' / recovery required' : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery retry outcome plan: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanKind ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanKind}` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanRecommendedAction ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanRecommendedAction}` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePlanRecoveryRequired ? ' / recovery required' : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery retry outcome approval: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeApprovalId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery retry outcome recovery execution plan: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanIdempotencyKey ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanIdempotencyKey}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery retry outcome mutation dry-run: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunIdempotencyKey ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunIdempotencyKey}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery retry outcome mutation adapter: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationAuditEventId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomeMutationAuditEventId}` : ''}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Checkpoint restore runtime runner lifecycle recovery retry outcome post-mutation verify: {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerifyStatus}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerifyIssueCount > 0 ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerifyIssueCount} issues` : ''}
                      {graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerifyAuditEventId ? ` / ${graph.checkpointResumeCheckpointRestoreRuntimeRunnerLifecycleRecoveryRetryOutcomePostMutationVerifyAuditEventId}` : ''}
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
