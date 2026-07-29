import { NextResponse } from 'next/server'

import {
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutation,
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter,
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation,
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapter,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification,
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan,
  GraphRuntimeGateServiceError,
  requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval,
  requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApproval,
} from '@/server/graph-runtime-gate-service'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_PLANS =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-plans'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_APPROVALS =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-approvals'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_EXECUTION_PLAN =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-execution-plan'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_MUTATION_DRY_RUN =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-mutation-dry-run'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_MUTATIONS =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-mutations'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_POST_MUTATION_VERIFICATIONS =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-post-mutation-verifications'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_PLAN =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-retry-execution-plan'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_MUTATION_DRY_RUN =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-retry-mutation-dry-run'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_MUTATIONS =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-retry-mutations'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_POST_MUTATION_VERIFICATIONS =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-retry-post-mutation-verifications'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_GATE =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-retry-execution-gate'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTIONS =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-retry-executions'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_POST_EXECUTION_VERIFICATIONS =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-retry-post-execution-verifications'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_LIFECYCLE_COMPLETION_VERIFICATIONS =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-retry-lifecycle-completion-verifications'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_PLANS =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-plans'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_RECOVERY_EXECUTION_PLANS =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-recovery-execution-plans'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_MUTATION_DRY_RUN =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-mutation-dry-run'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_MUTATIONS =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-mutations'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_POST_MUTATION_VERIFICATIONS =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-post-mutation-verifications'
const CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_APPROVALS =
  'checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-approvals'

interface RouteContext {
  params: Promise<{ gate?: string[] }>
}

export async function GET(request: Request, context: RouteContext) {
  const { gate = [] } = await context.params
  const gatePath = gate.join('/')

  if (
    gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_PLANS
    && gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_EXECUTION_PLAN
    && gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_MUTATION_DRY_RUN
    && gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_POST_MUTATION_VERIFICATIONS
    && gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_PLAN
    && gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_MUTATION_DRY_RUN
    && gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_POST_MUTATION_VERIFICATIONS
    && gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_GATE
    && gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_POST_EXECUTION_VERIFICATIONS
    && gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_LIFECYCLE_COMPLETION_VERIFICATIONS
    && gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_PLANS
    && gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_RECOVERY_EXECUTION_PLANS
    && gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_MUTATION_DRY_RUN
    && gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_POST_MUTATION_VERIFICATIONS
  ) {
    return NextResponse.json({ error: { code: 'GRAPH_RUNTIME_ROUTE_NOT_FOUND', message: 'Replay gate route not found' } }, { status: 404 })
  }

  const url = new URL(request.url)
  const projectId = url.searchParams.get('projectId')?.trim()
  const approvalId = url.searchParams.get('approvalId')?.trim() || null
  const recoveryApprovalId = url.searchParams.get('recoveryApprovalId')?.trim() || approvalId
  if (!projectId) {
    return NextResponse.json({ error: { code: 'GRAPH_RUNTIME_INVALID_INPUT', message: 'projectId is required' } }, { status: 400 })
  }

  try {
    if (gatePath === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_MUTATION_DRY_RUN) {
      const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun({ projectId, recoveryApprovalId })
      return NextResponse.json({ dryRun })
    }
    if (gatePath === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_POST_MUTATION_VERIFICATIONS) {
      const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification({ projectId, recoveryApprovalId })
      return NextResponse.json({ verification })
    }
    if (gatePath === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_PLAN) {
      const plan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan({ projectId, recoveryApprovalId })
      return NextResponse.json({ plan })
    }
    if (gatePath === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_MUTATION_DRY_RUN) {
      const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun({ projectId, recoveryApprovalId })
      return NextResponse.json({ dryRun })
    }
    if (gatePath === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_POST_MUTATION_VERIFICATIONS) {
      const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification({ projectId, recoveryApprovalId })
      return NextResponse.json({ verification })
    }
    if (gatePath === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTION_GATE) {
      const gate = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate({ projectId, recoveryApprovalId })
      return NextResponse.json({ gate })
    }
    if (gatePath === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_POST_EXECUTION_VERIFICATIONS) {
      const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification({ projectId, recoveryApprovalId })
      return NextResponse.json({ verification })
    }
    if (gatePath === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_LIFECYCLE_COMPLETION_VERIFICATIONS) {
      const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification({ projectId, recoveryApprovalId })
      return NextResponse.json({ verification })
    }
    if (gatePath === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_PLANS) {
      const plan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan({ projectId, recoveryApprovalId })
      return NextResponse.json({ plan })
    }
    if (gatePath === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_RECOVERY_EXECUTION_PLANS) {
      const plan = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan({
        projectId,
        recoveryApprovalId,
      })
      return NextResponse.json({ plan })
    }
    if (gatePath === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_MUTATION_DRY_RUN) {
      const dryRun = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun({
        projectId,
        recoveryApprovalId,
      })
      return NextResponse.json({ dryRun })
    }
    if (gatePath === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_POST_MUTATION_VERIFICATIONS) {
      const verification = await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification({
        projectId,
        recoveryApprovalId,
      })
      return NextResponse.json({ verification })
    }
    const plan = gatePath === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_EXECUTION_PLAN
      ? await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan({ projectId, recoveryApprovalId })
      : await getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan({ projectId, approvalId })
    return NextResponse.json({ plan })
  } catch (error) {
    if (error instanceof GraphRuntimeGateServiceError) {
      const status = error.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND' ? 404 : 400
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status })
    }
    throw error
  }
}

export async function POST(request: Request, context: RouteContext) {
  const { gate = [] } = await context.params
  const gatePath = gate.join('/')

  if (
    gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_APPROVALS
    && gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_APPROVALS
    && gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_MUTATIONS
    && gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_MUTATIONS
    && gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTIONS
    && gatePath !== CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_MUTATIONS
  ) {
    return NextResponse.json({ error: { code: 'GRAPH_RUNTIME_ROUTE_NOT_FOUND', message: 'Replay gate route not found' } }, { status: 404 })
  }

  const body = await request.json().catch(() => null)
  const projectId = typeof body?.projectId === 'string' ? body.projectId.trim() : ''
  if (!projectId) {
    return NextResponse.json({ error: { code: 'GRAPH_RUNTIME_INVALID_INPUT', message: 'projectId is required' } }, { status: 400 })
  }

  if (gatePath === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_MUTATIONS) {
    const recoveryApprovalId = typeof body?.recoveryApprovalId === 'string' && body.recoveryApprovalId.trim() ? body.recoveryApprovalId.trim() : null
    const expectedIdempotencyKey = typeof body?.expectedIdempotencyKey === 'string' ? body.expectedIdempotencyKey.trim() : ''
    const executedBy = typeof body?.executedBy === 'string' && body.executedBy.trim() ? body.executedBy.trim() : 'operator'
    const confirmRecoveryIntent = body?.confirmRecoveryIntent === true
    const reason = typeof body?.reason === 'string' && body.reason.trim() ? body.reason.trim() : null
    if (!expectedIdempotencyKey || !confirmRecoveryIntent) {
      return NextResponse.json({ error: { code: 'GRAPH_RUNTIME_INVALID_INPUT', message: 'expectedIdempotencyKey and confirmRecoveryIntent=true are required' } }, { status: 400 })
    }
    try {
      const result = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutation({
        projectId,
        recoveryApprovalId,
        expectedIdempotencyKey,
        executedBy,
        confirmRecoveryIntent,
        reason,
      })
      return NextResponse.json({ result }, { status: result.status === 'already_applied' ? 200 : 201 })
    } catch (error) {
      if (error instanceof GraphRuntimeGateServiceError) {
        const status = error.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND' ? 404 : 400
        return NextResponse.json({ error: { code: error.code, message: error.message } }, { status })
      }
      throw error
    }
  }

  if (gatePath === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_APPROVALS) {
    const recoveryApprovalId = typeof body?.recoveryApprovalId === 'string' && body.recoveryApprovalId.trim()
      ? body.recoveryApprovalId.trim()
      : typeof body?.approvalId === 'string' && body.approvalId.trim()
        ? body.approvalId.trim()
        : null
    const requestedBy = typeof body?.requestedBy === 'string' && body.requestedBy.trim() ? body.requestedBy.trim() : 'operator'
    const reason = typeof body?.reason === 'string' && body.reason.trim() ? body.reason.trim() : null
    try {
      const result = await requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApproval({
        projectId,
        recoveryApprovalId,
        requestedBy,
        reason,
      })
      return NextResponse.json(result, { status: result.created ? 201 : 200 })
    } catch (error) {
      if (error instanceof GraphRuntimeGateServiceError) {
        const status = error.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND' ? 404 : 400
        return NextResponse.json({ error: { code: error.code, message: error.message } }, { status })
      }
      throw error
    }
  }

  if (gatePath === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_MUTATIONS) {
    const recoveryApprovalId = typeof body?.recoveryApprovalId === 'string' && body.recoveryApprovalId.trim() ? body.recoveryApprovalId.trim() : null
    const expectedIdempotencyKey = typeof body?.expectedIdempotencyKey === 'string' ? body.expectedIdempotencyKey.trim() : ''
    const executedBy = typeof body?.executedBy === 'string' && body.executedBy.trim() ? body.executedBy.trim() : 'operator'
    const confirmRetryIntent = body?.confirmRetryIntent === true
    const reason = typeof body?.reason === 'string' && body.reason.trim() ? body.reason.trim() : null
    if (!expectedIdempotencyKey || !confirmRetryIntent) {
      return NextResponse.json({ error: { code: 'GRAPH_RUNTIME_INVALID_INPUT', message: 'expectedIdempotencyKey and confirmRetryIntent=true are required' } }, { status: 400 })
    }
    try {
      const result = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation({
        projectId,
        recoveryApprovalId,
        expectedIdempotencyKey,
        executedBy,
        confirmRetryIntent,
        reason,
      })
      return NextResponse.json({ result }, { status: result.status === 'already_applied' ? 200 : 201 })
    } catch (error) {
      if (error instanceof GraphRuntimeGateServiceError) {
        const status = error.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND' ? 404 : 400
        return NextResponse.json({ error: { code: error.code, message: error.message } }, { status })
      }
      throw error
    }
  }

  if (gatePath === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_EXECUTIONS) {
    const recoveryApprovalId = typeof body?.recoveryApprovalId === 'string' && body.recoveryApprovalId.trim()
      ? body.recoveryApprovalId.trim()
      : typeof body?.approvalId === 'string' && body.approvalId.trim()
        ? body.approvalId.trim()
        : null
    const expectedIdempotencyKey = typeof body?.expectedIdempotencyKey === 'string' ? body.expectedIdempotencyKey.trim() : ''
    const executedBy = typeof body?.executedBy === 'string' && body.executedBy.trim() ? body.executedBy.trim() : 'operator'
    const confirmRetryExecution = body?.confirmRetryExecution === true
    const reason = typeof body?.reason === 'string' && body.reason.trim() ? body.reason.trim() : null
    if (!expectedIdempotencyKey || !confirmRetryExecution) {
      return NextResponse.json({ error: { code: 'GRAPH_RUNTIME_INVALID_INPUT', message: 'expectedIdempotencyKey and confirmRetryExecution=true are required' } }, { status: 400 })
    }
    try {
      const result = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter({
        projectId,
        recoveryApprovalId,
        expectedIdempotencyKey,
        executedBy,
        confirmRetryExecution,
        reason,
      })
      return NextResponse.json({ result }, { status: result.status === 'already_applied' ? 200 : 201 })
    } catch (error) {
      if (error instanceof GraphRuntimeGateServiceError) {
        const status = error.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND' ? 404 : 400
        return NextResponse.json({ error: { code: error.code, message: error.message } }, { status })
      }
      throw error
    }
  }

  if (gatePath === CHECKPOINT_RESTORE_RUNTIME_RUNNER_LIFECYCLE_RECOVERY_RETRY_OUTCOME_MUTATIONS) {
    const recoveryApprovalId = typeof body?.recoveryApprovalId === 'string' && body.recoveryApprovalId.trim() ? body.recoveryApprovalId.trim() : null
    const expectedIdempotencyKey = typeof body?.expectedIdempotencyKey === 'string' ? body.expectedIdempotencyKey.trim() : ''
    const executedBy = typeof body?.executedBy === 'string' && body.executedBy.trim() ? body.executedBy.trim() : 'operator'
    const confirmRetryOutcomeMutation = body?.confirmRetryOutcomeMutation === true
    const reason = typeof body?.reason === 'string' && body.reason.trim() ? body.reason.trim() : null
    if (!expectedIdempotencyKey || !confirmRetryOutcomeMutation) {
      return NextResponse.json({ error: { code: 'GRAPH_RUNTIME_INVALID_INPUT', message: 'expectedIdempotencyKey and confirmRetryOutcomeMutation=true are required' } }, { status: 400 })
    }
    try {
      const result = await executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapter({
        projectId,
        recoveryApprovalId,
        expectedIdempotencyKey,
        executedBy,
        confirmRetryOutcomeMutation,
        reason,
      })
      return NextResponse.json({ result }, { status: result.status === 'already_applied' ? 200 : 201 })
    } catch (error) {
      if (error instanceof GraphRuntimeGateServiceError) {
        const status = error.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND' ? 404 : 400
        return NextResponse.json({ error: { code: error.code, message: error.message } }, { status })
      }
      throw error
    }
  }

  const requestedBy = typeof body?.requestedBy === 'string' && body.requestedBy.trim() ? body.requestedBy.trim() : 'operator'
  const approvalId = typeof body?.approvalId === 'string' && body.approvalId.trim() ? body.approvalId.trim() : null
  const reason = typeof body?.reason === 'string' && body.reason.trim() ? body.reason.trim() : null

  try {
    const result = await requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval({
      projectId,
      requestedBy,
      approvalId,
      reason,
    })
    return NextResponse.json(result, { status: result.created ? 201 : 200 })
  } catch (error) {
    if (error instanceof GraphRuntimeGateServiceError) {
      const status = error.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND' ? 404 : 400
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status })
    }
    throw error
  }
}
