import { describe, expect, it, vi } from 'vitest'

import {
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlanSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRunSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerificationSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlanSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGateSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerificationSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalRecordSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlanSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapterResultSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerificationSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerificationSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRunSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerificationSchema,
  CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlanSchema,
} from '@/shared/roadmap-domain-contracts'

import { GET, POST } from './route'

const mocks = vi.hoisted(() => ({
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutation: vi.fn(),
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter: vi.fn(),
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation: vi.fn(),
  executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapter: vi.fn(),
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan: vi.fn(),
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun: vi.fn(),
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification: vi.fn(),
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan: vi.fn(),
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate: vi.fn(),
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification: vi.fn(),
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan: vi.fn(),
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan: vi.fn(),
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun: vi.fn(),
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification: vi.fn(),
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification: vi.fn(),
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun: vi.fn(),
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification: vi.fn(),
  getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan: vi.fn(),
  requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval: vi.fn(),
  requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApproval: vi.fn(),
}))

vi.mock('@/server/graph-runtime-gate-service', async () => {
  const actual = await vi.importActual<typeof import('@/server/graph-runtime-gate-service')>('@/server/graph-runtime-gate-service')
  return {
    ...actual,
    executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutation:
      mocks.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutation,
    executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter:
      mocks.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter,
    executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation:
      mocks.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation,
    executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapter:
      mocks.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapter,
    getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan:
      mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan,
    getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun:
      mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun,
    getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification:
      mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification,
    getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan:
      mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan,
    getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate:
      mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate,
    getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification:
      mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification,
    getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan:
      mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan,
    getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan:
      mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan,
    getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun:
      mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun,
    getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification:
      mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification,
    getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification:
      mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification,
    getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun:
      mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun,
    getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification:
      mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification,
    getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan:
      mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan,
    requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval:
      mocks.requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval,
    requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApproval:
      mocks.requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApproval,
  }
})

describe('/api/agentops/graphs/replay/[...gate]', () => {
  it('dispatches lifecycle recovery plan requests', async () => {
    const plan = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlanSchema.parse({
      id: 'pgrr_lifecycle_recovery_plan_prj_1',
      projectId: 'prj_1',
      status: 'ready',
      issueCount: 0,
      blockedReasons: [],
      lifecycleCompletionVerificationId: 'pgrr_lifecycle_completion_prj_1',
      lifecycleCompletionVerificationStatus: 'ready',
      runnerExecutionAuditEventId: 'audit_1',
      runnerExecutionOutboxId: 'outbox_1',
      runId: 'run_1',
      agentRunStatus: 'complete',
      lifecycleOutcome: 'complete',
      recoveryRequired: false,
      outputMessageCount: 1,
      outputArtifactCount: 0,
      planKind: 'archive_success',
      recommendedAction: 'archive_run_evidence',
      archivePlanSteps: ['preserve_run_output_evidence', 'link_messages_and_artifacts'],
      recoveryPlanSteps: [],
      checks: [
        {
          id: 'lifecycle-completion-verification-ready',
          status: 'pass',
          detail: 'Lifecycle completion verification is ready.',
          evidenceId: null,
        },
        {
          id: 'terminal-outcome-present',
          status: 'pass',
          detail: 'Terminal runner outcome is present.',
          evidenceId: null,
        },
        {
          id: 'success-archive-plan-present',
          status: 'pass',
          detail: 'Success archive plan is present.',
          evidenceId: null,
        },
      ],
      forbiddenRuntimeActions: ['agentrunner_resume', 'agentrunner_dispatch', 'agentrunner_retry'],
      executionPolicy: 'checkpoint_restore_runtime_resume_runner_lifecycle_recovery_plan_only_no_mutation',
      evidence: [],
      generatedAt: Date.now(),
    })
    mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan.mockResolvedValueOnce(plan)

    const response = await GET(
      new Request(
        'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-plans?projectId=prj_1&approvalId=papr_1',
      ),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-plans'] }) },
    )
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ plan })
    expect(mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPlan).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_1',
    })
  })

  it('rejects missing projectId for lifecycle recovery plan requests', async () => {
    const response = await GET(
      new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-plans'),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-plans'] }) },
    )
    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'GRAPH_RUNTIME_INVALID_INPUT', message: 'projectId is required' },
    })
  })

  it('dispatches lifecycle recovery execution plan requests', async () => {
    const plan = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlanSchema.parse({
      id: 'crcrrlrep_crcrrlrp_run_1',
      projectId: 'prj_1',
      status: 'ready',
      issueCount: 0,
      blockedReasons: [],
      recoveryApprovalId: 'papr_recovery',
      recoveryApprovalStatus: 'APPROVED',
      recoveryApprovalVersion: 2,
      recoveryPlanId: 'crcrrlrp_run_1',
      recoveryPlanStatus: 'ready',
      recoveryPlanKind: 'manual_recovery',
      lifecycleCompletionVerificationId: 'crcrrlcv_run_1',
      runId: 'run_1',
      recoveryRequired: true,
      recoveryExecutionIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_execution_plan:crcrrlrp_run_1:papr_recovery',
      targetAction: 'manual_runner_lifecycle_recovery',
      plannedRecoverySteps: ['review_runner_error_evidence', 'require_separate_mutation_gate'],
      writeOrder: ['verify_recovery_approval_approved', 'require_separate_recovery_mutation_gate'],
      checks: [
        {
          id: 'recovery-approval-approved',
          status: 'pass',
          detail: 'Recovery approval is approved.',
          evidenceId: 'papr_recovery',
        },
      ],
      allowedRuntimeActions: ['prepare_recovery_execution_plan'],
      forbiddenRuntimeActions: ['agentrunner_retry'],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_execution_plan_only_no_retry',
      evidence: [],
      generatedAt: Date.now(),
    })
    mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan.mockResolvedValueOnce(plan)

    const response = await GET(
      new Request(
        'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-execution-plan?projectId=prj_1&recoveryApprovalId=papr_recovery',
      ),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-execution-plan'] }) },
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ plan })
    expect(mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryExecutionPlan).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('dispatches lifecycle recovery retry outcome mutation dry-run requests', async () => {
    const dryRun = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRunSchema.parse({
      id: 'crcrrlromdr_crcrrlrrepe_crcrrlrop_crcrrlcv_run_1',
      projectId: 'prj_1',
      status: 'ready',
      issueCount: 0,
      blockedReasons: [],
      retryOutcomeRecoveryExecutionPlanId: 'crcrrlrrepe_crcrrlrop_crcrrlcv_run_1',
      retryOutcomeRecoveryExecutionPlanStatus: 'ready',
      retryOutcomeRecoveryExecutionIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_recovery_execution_plan:key',
      retryOutcomeMutationIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_mutation_dry_run:key',
      duplicateRetryOutcomeMutationEventId: null,
      retryOutcomeApprovalId: 'papr_recovery',
      retryOutcomeApprovalStatus: 'APPROVED',
      retryOutcomeApprovalVersion: 2,
      retryOutcomePlanId: 'crcrrlrop_run_1',
      retryOutcomePlanStatus: 'ready',
      retryOutcomePlanKind: 'manual_retry_recovery',
      retryOutcomeRecommendedAction: 'open_manual_retry_recovery_review',
      retryLifecycleCompletionVerificationId: 'crcrrlcv_run_1',
      retryRunId: 'run_1',
      recoveryRequired: true,
      expectedEffects: [
        { target: 'project_events', effect: 'append_manual_retry_outcome_recovery_requested_event', mode: 'future_mutation_only' },
        { target: 'agent_runs', effect: 'no_retry', mode: 'forbidden' },
      ],
      simulatedWriteOrder: ['verify_retry_outcome_recovery_execution_plan_ready', 'verify_retry_outcome_recovery_mutation_idempotency'],
      checks: [
        {
          id: 'retry-outcome-recovery-execution-plan-ready',
          status: 'pass',
          detail: 'Retry outcome recovery execution plan is ready.',
          evidenceId: 'crcrrlrrepe_crcrrlrop_crcrrlcv_run_1',
        },
      ],
      forbiddenRuntimeActions: ['agentrunner_retry'],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_mutation_dry_run_only_no_retry',
      evidence: [],
      generatedAt: Date.now(),
    })
    mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun.mockResolvedValueOnce(dryRun)

    const response = await GET(
      new Request(
        'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-mutation-dry-run?projectId=prj_1&recoveryApprovalId=papr_recovery',
      ),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-mutation-dry-run'] }) },
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ dryRun })
    expect(mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationDryRun).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('dispatches lifecycle recovery mutation dry-run requests', async () => {
    const dryRun = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRunSchema.parse({
      id: 'crcrrlrmdr_crcrrlrep_crcrrlrp_run_1',
      projectId: 'prj_1',
      status: 'ready',
      issueCount: 0,
      blockedReasons: [],
      recoveryExecutionPlanId: 'crcrrlrep_crcrrlrp_run_1',
      recoveryExecutionPlanStatus: 'ready',
      recoveryApprovalId: 'papr_recovery',
      recoveryApprovalStatus: 'APPROVED',
      recoveryPlanId: 'crcrrlrp_run_1',
      lifecycleCompletionVerificationId: 'crcrrlcv_run_1',
      runId: 'run_1',
      recoveryMutationIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_mutation_dry_run:key',
      duplicateRecoveryMutationEventId: null,
      expectedEffects: [
        { target: 'project_events', effect: 'append_manual_recovery_requested_event', mode: 'future_mutation_only' },
        { target: 'agent_runs', effect: 'no_retry', mode: 'forbidden' },
      ],
      simulatedWriteOrder: ['verify_recovery_execution_plan_ready', 'verify_recovery_mutation_idempotency'],
      checks: [
        {
          id: 'recovery-execution-plan-ready',
          status: 'pass',
          detail: 'Recovery execution plan is ready.',
          evidenceId: 'crcrrlrep_crcrrlrp_run_1',
        },
      ],
      forbiddenRuntimeActions: ['agentrunner_retry'],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_mutation_dry_run_only_no_retry',
      evidence: [],
      generatedAt: Date.now(),
    })
    mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun.mockResolvedValueOnce(dryRun)

    const response = await GET(
      new Request(
        'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-mutation-dry-run?projectId=prj_1&recoveryApprovalId=papr_recovery',
      ),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-mutation-dry-run'] }) },
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ dryRun })
    expect(mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutationDryRun).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('dispatches lifecycle recovery post-mutation verification requests', async () => {
    const verification = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerificationSchema.parse({
      id: 'crcrrlrpmv_crcrrlrmdr_crcrrlrep_crcrrlrp_run_1',
      projectId: 'prj_1',
      status: 'ready',
      issueCount: 0,
      blockedReasons: [],
      recoveryMutationDryRunId: 'crcrrlrmdr_crcrrlrep_crcrrlrp_run_1',
      recoveryMutationDryRunStatus: 'ready',
      recoveryMutationIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_mutation_dry_run:key',
      recoveryExecutionPlanId: 'crcrrlrep_crcrrlrp_run_1',
      recoveryApprovalId: 'papr_recovery',
      recoveryApprovalStatus: 'APPROVED',
      recoveryPlanId: 'crcrrlrp_run_1',
      lifecycleCompletionVerificationId: 'crcrrlcv_run_1',
      runId: 'run_1',
      auditEventId: 'pevt_recovery',
      outboxId: 'pout_recovery',
      graphProjectionStatus: 'executed',
      checks: [
        {
          id: 'recovery-mutation-audit-event-present',
          status: 'pass',
          detail: 'Recovery mutation audit event exists.',
          evidenceId: 'pevt_recovery',
        },
      ],
      forbiddenRuntimeActions: ['agentrunner_retry', 'langgraph_adapter'],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_post_mutation_verify_only_no_retry',
      evidence: [],
      generatedAt: Date.now(),
    })
    mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification.mockResolvedValueOnce(verification)

    const response = await GET(
      new Request(
        'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-post-mutation-verifications?projectId=prj_1&recoveryApprovalId=papr_recovery',
      ),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-post-mutation-verifications'] }) },
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ verification })
    expect(mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryPostMutationVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('dispatches lifecycle recovery retry execution plan requests', async () => {
    const plan = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlanSchema.parse({
      id: 'crcrrlrrep_crcrrlrpmv_crcrrlrmdr_crcrrlrep_crcrrlrp_run_1',
      projectId: 'prj_1',
      status: 'ready',
      issueCount: 0,
      blockedReasons: [],
      postMutationVerificationId: 'crcrrlrpmv_crcrrlrmdr_crcrrlrep_crcrrlrp_run_1',
      postMutationVerificationStatus: 'ready',
      recoveryMutationAuditEventId: 'pevt_recovery',
      recoveryMutationOutboxId: 'pout_recovery',
      recoveryMutationIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_mutation_dry_run:key',
      recoveryApprovalId: 'papr_recovery',
      recoveryPlanId: 'crcrrlrp_run_1',
      lifecycleCompletionVerificationId: 'crcrrlcv_run_1',
      runId: 'run_1',
      retryExecutionIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_plan:pevt_recovery',
      targetAction: 'manual_runner_retry_execution',
      retryExecutionSteps: [
        'verify_recovery_intent_evidence_ready',
        'derive_retry_execution_idempotency_key',
      ],
      writeOrder: [
        'verify_post_mutation_verification_ready',
        'derive_retry_execution_idempotency_key',
      ],
      retryRequest: {
        sourceRunId: 'run_1',
        recoveryApprovalId: 'papr_recovery',
        recoveryPlanId: 'crcrrlrp_run_1',
        reason: 'Manual operator retry requires a separate retry mutation gate after verified recovery intent evidence.',
        mode: 'manual_operator_retry_required',
      },
      rollbackPrerequisites: ['retry_mutation_not_yet_executed'],
      humanConfirmationPoints: ['confirm_retry_reason'],
      checks: [
        {
          id: 'post-mutation-verification-ready',
          status: 'pass',
          detail: 'Recovery post-mutation verification is ready.',
          evidenceId: 'crcrrlrpmv_crcrrlrmdr_crcrrlrep_crcrrlrp_run_1',
        },
      ],
      allowedRuntimeActions: ['prepare_retry_execution_plan'],
      forbiddenRuntimeActions: ['agentrunner_retry', 'langgraph_adapter'],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_plan_only_no_retry',
      evidence: [],
      generatedAt: Date.now(),
    })
    mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan.mockResolvedValueOnce(plan)

    const response = await GET(
      new Request(
        'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-execution-plan?projectId=prj_1&recoveryApprovalId=papr_recovery',
      ),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-retry-execution-plan'] }) },
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ plan })
    expect(mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionPlan).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('dispatches lifecycle recovery retry mutation dry-run requests', async () => {
    const dryRun = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRunSchema.parse({
      id: 'crcrrlrrmdr_crcrrlrrep_crcrrlrpmv_crcrrlrmdr_crcrrlrep_crcrrlrp_run_1',
      projectId: 'prj_1',
      status: 'ready',
      issueCount: 0,
      blockedReasons: [],
      retryExecutionPlanId: 'crcrrlrrep_crcrrlrpmv_crcrrlrmdr_crcrrlrep_crcrrlrp_run_1',
      retryExecutionPlanStatus: 'ready',
      retryExecutionIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_plan:pevt_recovery',
      retryMutationIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_mutation_dry_run:key',
      duplicateRetryMutationEventId: null,
      recoveryMutationAuditEventId: 'pevt_recovery',
      recoveryMutationOutboxId: 'pout_recovery',
      recoveryApprovalId: 'papr_recovery',
      recoveryPlanId: 'crcrrlrp_run_1',
      lifecycleCompletionVerificationId: 'crcrrlcv_run_1',
      runId: 'run_1',
      expectedEffects: [
        { target: 'project_events', effect: 'append_manual_retry_requested_event', mode: 'future_mutation_only' },
        { target: 'agent_runs', effect: 'no_retry', mode: 'forbidden' },
      ],
      simulatedWriteOrder: [
        'verify_retry_execution_plan_ready',
        'verify_retry_mutation_idempotency',
      ],
      checks: [
        {
          id: 'retry-execution-plan-ready',
          status: 'pass',
          detail: 'Retry execution plan is ready.',
          evidenceId: 'crcrrlrrep_crcrrlrpmv_crcrrlrmdr_crcrrlrep_crcrrlrp_run_1',
        },
      ],
      forbiddenRuntimeActions: ['agentrunner_retry', 'langgraph_adapter'],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_mutation_dry_run_only_no_retry',
      evidence: [],
      generatedAt: Date.now(),
    })
    mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun.mockResolvedValueOnce(dryRun)

    const response = await GET(
      new Request(
        'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-mutation-dry-run?projectId=prj_1&recoveryApprovalId=papr_recovery',
      ),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-retry-mutation-dry-run'] }) },
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ dryRun })
    expect(mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutationDryRun).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('dispatches lifecycle recovery retry post-mutation verification requests', async () => {
    const verification = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerificationSchema.parse({
      id: 'crcrrlrrpmv_crcrrlrrmdr_crcrrlrrep_1',
      projectId: 'prj_1',
      status: 'ready',
      issueCount: 0,
      blockedReasons: [],
      retryMutationDryRunId: 'crcrrlrrmdr_crcrrlrrep_1',
      retryMutationDryRunStatus: 'ready',
      retryMutationIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_mutation_dry_run:key',
      retryExecutionPlanId: 'crcrrlrrep_1',
      retryExecutionIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_plan:pevt_recovery',
      recoveryMutationAuditEventId: 'pevt_recovery',
      recoveryMutationOutboxId: 'pout_recovery',
      recoveryApprovalId: 'papr_recovery',
      recoveryPlanId: 'crcrrlrp_run_1',
      lifecycleCompletionVerificationId: 'crcrrlcv_run_1',
      runId: 'run_1',
      auditEventId: 'pevt_retry',
      outboxId: 'pout_retry',
      graphProjectionStatus: 'executed',
      checks: [
        { id: 'retry-mutation-audit-event-present', status: 'pass', detail: 'Retry event exists.', evidenceId: 'pevt_retry' },
        { id: 'retry-mutation-audit-event-type-valid', status: 'pass', detail: 'Retry event type is valid.', evidenceId: 'pevt_retry' },
        { id: 'retry-mutation-outbox-present', status: 'pass', detail: 'Outbox exists.', evidenceId: 'pout_retry' },
        { id: 'retry-mutation-payload-complete', status: 'pass', detail: 'Payload complete.', evidenceId: 'pevt_retry' },
        { id: 'graph-projection-executed', status: 'pass', detail: 'Graph executed.', evidenceId: 'pevt_retry' },
        { id: 'runner-retry-still-forbidden', status: 'pass', detail: 'Runner retry forbidden.', evidenceId: 'pevt_retry' },
        { id: 'queue-lease-still-forbidden', status: 'pass', detail: 'Queue lease forbidden.', evidenceId: 'pevt_retry' },
        { id: 'langgraph-still-forbidden', status: 'pass', detail: 'LangGraph forbidden.', evidenceId: 'pevt_retry' },
      ],
      forbiddenRuntimeActions: ['agentrunner_retry', 'runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation', 'langgraph_adapter'],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_post_mutation_verify_only_no_retry',
      evidence: [],
      generatedAt: Date.now(),
    })
    mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification.mockResolvedValueOnce(verification)

    const response = await GET(
      new Request(
        'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-post-mutation-verifications?projectId=prj_1&recoveryApprovalId=papr_recovery',
      ),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-retry-post-mutation-verifications'] }) },
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ verification })
    expect(mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('dispatches lifecycle recovery retry execution gate requests', async () => {
    const gate = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGateSchema.parse({
      id: 'crcrrlrreg_crcrrlrrpmv_crcrrlrrmdr_crcrrlrrep_1',
      projectId: 'prj_1',
      status: 'ready',
      canEnterRetryExecutionGate: true,
      issueCount: 0,
      blockedReasons: [],
      retryPostMutationVerificationId: 'crcrrlrrpmv_crcrrlrrmdr_crcrrlrrep_1',
      retryPostMutationVerificationStatus: 'ready',
      retryMutationAuditEventId: 'pevt_retry',
      retryMutationOutboxId: 'pout_retry',
      retryMutationIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_mutation_dry_run:key',
      retryExecutionPlanId: 'crcrrlrrep_1',
      retryExecutionIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_plan:pevt_recovery',
      recoveryMutationAuditEventId: 'pevt_recovery',
      recoveryMutationOutboxId: 'pout_recovery',
      recoveryApprovalId: 'papr_recovery',
      recoveryPlanId: 'crcrrlrp_run_1',
      lifecycleCompletionVerificationId: 'crcrrlcv_run_1',
      runId: 'run_1',
      targetAction: 'manual_runner_retry_execution',
      targetEndpoint: '/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-executions',
      allowedRuntimeActions: ['operator_review_retry_execution_gate'],
      forbiddenRuntimeActions: ['agentrunner_retry', 'runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation', 'langgraph_adapter'],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_gate_only_no_retry',
      checks: [
        { id: 'retry-post-mutation-verification-ready', status: 'pass', detail: 'Verification ready.', evidenceId: 'crcrrlrrpmv_crcrrlrrmdr_crcrrlrrep_1' },
        { id: 'retry-intent-audit-event-present', status: 'pass', detail: 'Retry event exists.', evidenceId: 'pevt_retry' },
        { id: 'retry-intent-outbox-present', status: 'pass', detail: 'Outbox exists.', evidenceId: 'pout_retry' },
        { id: 'retry-execution-plan-present', status: 'pass', detail: 'Retry execution plan exists.', evidenceId: 'crcrrlrrep_1' },
        { id: 'retry-execution-idempotency-key-present', status: 'pass', detail: 'Retry execution key exists.', evidenceId: 'crcrrlrrep_1' },
        { id: 'failed-run-context-present', status: 'pass', detail: 'Run context exists.', evidenceId: 'run_1' },
        { id: 'operator-review-required', status: 'pass', detail: 'Operator review required.', evidenceId: 'crcrrlrrpmv_crcrrlrrmdr_crcrrlrrep_1' },
        { id: 'runner-retry-still-forbidden', status: 'pass', detail: 'Runner retry forbidden.', evidenceId: 'pevt_retry' },
        { id: 'queue-lease-still-forbidden', status: 'pass', detail: 'Queue lease forbidden.', evidenceId: 'pevt_retry' },
        { id: 'langgraph-still-forbidden', status: 'pass', detail: 'LangGraph forbidden.', evidenceId: 'pevt_retry' },
      ],
      evidence: [],
      generatedAt: Date.now(),
    })
    mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate.mockResolvedValueOnce(gate)

    const response = await GET(
      new Request(
        'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-execution-gate?projectId=prj_1&recoveryApprovalId=papr_recovery',
      ),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-retry-execution-gate'] }) },
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ gate })
    expect(mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('dispatches lifecycle recovery retry post-execution verification requests', async () => {
    const verification = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerificationSchema.parse({
      id: 'crcrrlrrpev_pevt_retry_execution',
      projectId: 'prj_1',
      status: 'ready',
      issueCount: 0,
      blockedReasons: [],
      retryExecutionAuditEventId: 'pevt_retry_execution',
      retryExecutionOutboxId: 'pout_retry_execution',
      retryExecutionGateId: 'crcrrlrreg_1',
      retryExecutionIdempotencyKey: 'retry_execution_key',
      retryExecutionStartedIdempotencyKey: 'checkpoint.restore.runtime_runner.lifecycle_recovery.retry_execution_started:retry_execution_key',
      retryMutationAuditEventId: 'pevt_retry',
      retryMutationOutboxId: 'pout_retry',
      retryExecutionPlanId: 'crcrrlrrep_1',
      sourceRunId: 'run_failed',
      retryRunId: 'run_retry',
      conversationId: 'conv_1',
      agentId: 'agent_1',
      triggerMessageId: 'msg_1',
      agentRunStatus: 'running',
      graphProjectionStatus: 'executed',
      checks: [
        { id: 'retry-execution-audit-event-present', status: 'pass', detail: 'Audit event exists.', evidenceId: 'pevt_retry_execution' },
        { id: 'retry-execution-audit-event-type-valid', status: 'pass', detail: 'Type valid.', evidenceId: 'pevt_retry_execution' },
        { id: 'retry-execution-outbox-present', status: 'pass', detail: 'Outbox exists.', evidenceId: 'pout_retry_execution' },
        { id: 'retry-execution-payload-complete', status: 'pass', detail: 'Payload complete.', evidenceId: 'pevt_retry_execution' },
        { id: 'retry-run-id-present', status: 'pass', detail: 'Run id present.', evidenceId: 'run_retry' },
        { id: 'retry-agent-run-row-present', status: 'pass', detail: 'Agent run exists.', evidenceId: 'run_retry' },
        { id: 'retry-agent-run-lineage-valid', status: 'pass', detail: 'Lineage valid.', evidenceId: 'run_retry' },
        { id: 'graph-projection-executed', status: 'pass', detail: 'Projection executed.', evidenceId: 'pevt_retry_execution' },
        { id: 'runner-queue-still-forbidden', status: 'pass', detail: 'Queue forbidden.', evidenceId: 'pevt_retry_execution' },
        { id: 'task-worker-lease-still-forbidden', status: 'pass', detail: 'Lease forbidden.', evidenceId: 'pevt_retry_execution' },
        { id: 'langgraph-still-forbidden', status: 'pass', detail: 'LangGraph forbidden.', evidenceId: 'pevt_retry_execution' },
      ],
      forbiddenRuntimeActions: ['runner_recovery_auto_requeue', 'runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation', 'langgraph_adapter'],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_post_execution_verify_only_no_mutation',
      evidence: [],
      generatedAt: Date.now(),
    })
    mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification.mockResolvedValueOnce(verification)

    const response = await GET(
      new Request(
        'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-post-execution-verifications?projectId=prj_1&recoveryApprovalId=papr_recovery',
      ),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-retry-post-execution-verifications'] }) },
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ verification })
    expect(mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('dispatches lifecycle recovery retry lifecycle completion verification requests', async () => {
    const verification = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerificationSchema.parse({
      id: 'crcrrlrrlcv_run_retry',
      projectId: 'prj_1',
      status: 'ready',
      issueCount: 0,
      blockedReasons: [],
      retryPostExecutionVerificationId: 'crcrrlrrpev_pevt_retry_execution',
      retryPostExecutionVerificationStatus: 'ready',
      retryExecutionAuditEventId: 'pevt_retry_execution',
      retryExecutionOutboxId: 'pout_retry_execution',
      retryRunId: 'run_retry',
      agentRunStatus: 'complete',
      runFinishedAt: 2,
      lifecycleOutcome: 'complete',
      recoveryRequired: false,
      outputMessageCount: 1,
      outputArtifactCount: 0,
      graphProjectionStatus: 'ready',
      checks: [
        { id: 'retry-post-execution-verification-ready', status: 'pass', detail: 'Post verify ready.', evidenceId: 'crcrrlrrpev_pevt_retry_execution' },
        { id: 'retry-agent-run-row-present', status: 'pass', detail: 'Run exists.', evidenceId: 'run_retry' },
        { id: 'retry-agent-run-terminal', status: 'pass', detail: 'Run complete.', evidenceId: 'run_retry' },
        { id: 'retry-agent-run-finished-at-present', status: 'pass', detail: 'finishedAt present.', evidenceId: 'run_retry' },
        { id: 'retry-run-output-evidence-present', status: 'pass', detail: 'Output exists.', evidenceId: 'msg_retry' },
        { id: 'retry-artifact-message-linkage-readable', status: 'pass', detail: 'Artifacts scanned.', evidenceId: null },
        { id: 'retry-failure-recovery-entry-available', status: 'pass', detail: 'No recovery required.', evidenceId: 'run_retry' },
        { id: 'no-runner-retry-during-verify', status: 'pass', detail: 'No retry.', evidenceId: 'pevt_retry_execution' },
        { id: 'no-queue-lease-mutation-during-verify', status: 'pass', detail: 'No queue lease mutation.', evidenceId: 'pevt_retry_execution' },
        { id: 'no-langgraph-execution-during-verify', status: 'pass', detail: 'No LangGraph.', evidenceId: 'pevt_retry_execution' },
      ],
      forbiddenRuntimeActions: ['runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation', 'langgraph_adapter', 'agentrunner_retry', 'runner_recovery_auto_retry'],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_lifecycle_completion_verify_only_no_mutation',
      evidence: [],
      generatedAt: Date.now(),
    })
    mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification.mockResolvedValueOnce(verification)

    const response = await GET(
      new Request(
        'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-lifecycle-completion-verifications?projectId=prj_1&recoveryApprovalId=papr_recovery',
      ),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-retry-lifecycle-completion-verifications'] }) },
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ verification })
    expect(mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('dispatches lifecycle recovery retry outcome plan requests', async () => {
    const plan = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlanSchema.parse({
      id: 'crcrrlrrop_run_retry',
      projectId: 'prj_1',
      status: 'ready',
      issueCount: 0,
      blockedReasons: [],
      retryLifecycleCompletionVerificationId: 'crcrrlrrlcv_run_retry',
      retryLifecycleCompletionVerificationStatus: 'ready',
      retryExecutionAuditEventId: 'pevt_retry_execution',
      retryExecutionOutboxId: 'pout_retry_execution',
      retryRunId: 'run_retry',
      agentRunStatus: 'complete',
      lifecycleOutcome: 'complete',
      recoveryRequired: false,
      outputMessageCount: 1,
      outputArtifactCount: 0,
      planKind: 'archive_retry_success',
      recommendedAction: 'archive_retry_success_evidence',
      archivePlanSteps: [
        'preserve_retry_run_output_evidence',
        'link_retry_messages_and_artifacts',
        'mark_retry_recovery_path_complete',
        'keep_retry_replay_audit_readable',
      ],
      recoveryPlanSteps: [],
      checks: [
        { id: 'retry-lifecycle-completion-verification-ready', status: 'pass', detail: 'Lifecycle ready.', evidenceId: 'crcrrlrrlcv_run_retry' },
        { id: 'retry-terminal-outcome-present', status: 'pass', detail: 'Complete.', evidenceId: 'run_retry' },
        { id: 'retry-success-archive-plan-present', status: 'pass', detail: 'Archive plan present.', evidenceId: 'run_retry' },
        { id: 'retry-failure-recovery-plan-present', status: 'pass', detail: 'No recovery plan required.', evidenceId: 'run_retry' },
        { id: 'human-approval-required-for-additional-retry', status: 'pass', detail: 'No additional retry.', evidenceId: 'run_retry' },
        { id: 'no-runner-retry-during-plan', status: 'pass', detail: 'No runner retry.', evidenceId: 'pevt_retry_execution' },
        { id: 'no-queue-lease-mutation-during-plan', status: 'pass', detail: 'No queue lease mutation.', evidenceId: 'pevt_retry_execution' },
        { id: 'no-langgraph-execution-during-plan', status: 'pass', detail: 'No LangGraph.', evidenceId: 'pevt_retry_execution' },
      ],
      forbiddenRuntimeActions: ['runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation', 'langgraph_adapter', 'additional_agentrunner_retry'],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_plan_only_no_mutation',
      evidence: [],
      generatedAt: Date.now(),
    })
    mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan.mockResolvedValueOnce(plan)

    const response = await GET(
      new Request(
        'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-plans?projectId=prj_1&recoveryApprovalId=papr_recovery',
      ),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-plans'] }) },
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ plan })
    expect(mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('dispatches lifecycle recovery retry outcome recovery execution plan requests', async () => {
    const plan = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlanSchema.parse({
      id: 'crcrrlrrorep_crcrrlrrop_run_retry',
      projectId: 'prj_1',
      status: 'ready',
      issueCount: 0,
      blockedReasons: [],
      retryOutcomeApprovalId: 'papr_retry_outcome',
      retryOutcomeApprovalStatus: 'APPROVED',
      retryOutcomeApprovalVersion: 2,
      retryOutcomePlanId: 'crcrrlrrop_run_retry',
      retryOutcomePlanStatus: 'ready',
      retryOutcomePlanKind: 'manual_retry_recovery',
      retryOutcomeRecommendedAction: 'open_manual_retry_recovery_review',
      retryLifecycleCompletionVerificationId: 'crcrrlrrlcv_run_retry',
      retryRunId: 'run_retry',
      recoveryRequired: true,
      retryOutcomeRecoveryExecutionIdempotencyKey: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_recovery_execution_plan:crcrrlrrop_run_retry:papr_retry_outcome',
      targetAction: 'manual_runner_retry_outcome_recovery',
      plannedRecoverySteps: [
        'review_retry_runner_error_evidence',
        'classify_retry_failure_mode',
        'confirm_operator_retry_recovery_decision',
        'preserve_retry_run_output_evidence',
        'prepare_future_retry_mutation_inputs',
        'require_separate_retry_mutation_gate',
        'verify_no_auto_retry_from_execution_plan',
      ],
      writeOrder: [
        'verify_retry_outcome_approval_approved',
        'verify_manual_retry_recovery_plan_ready',
        'derive_retry_outcome_recovery_execution_idempotency_key',
        'prepare_future_retry_mutation_inputs',
        'require_separate_retry_mutation_gate',
      ],
      checks: [
        { id: 'retry-outcome-approval-approved', status: 'pass', detail: 'Approved.', evidenceId: 'papr_retry_outcome' },
        { id: 'retry-outcome-manual-recovery-plan-ready', status: 'pass', detail: 'Ready.', evidenceId: 'crcrrlrrop_run_retry' },
        { id: 'retry-outcome-manual-recovery-required', status: 'pass', detail: 'Required.', evidenceId: 'crcrrlrrlcv_run_retry' },
        { id: 'retry-run-id-present', status: 'pass', detail: 'Run present.', evidenceId: 'run_retry' },
        { id: 'retry-outcome-recovery-execution-idempotency-key-derived', status: 'pass', detail: 'Derived.', evidenceId: 'papr_retry_outcome' },
        { id: 'separate-mutation-gate-required', status: 'pass', detail: 'Separate gate required.', evidenceId: 'papr_retry_outcome' },
        { id: 'no-runner-retry-during-execution-plan', status: 'pass', detail: 'No retry.', evidenceId: 'run_retry' },
        { id: 'no-queue-lease-mutation-during-execution-plan', status: 'pass', detail: 'No queue mutation.', evidenceId: 'papr_retry_outcome' },
        { id: 'no-langgraph-execution-during-execution-plan', status: 'pass', detail: 'No LangGraph.', evidenceId: 'papr_retry_outcome' },
      ],
      allowedRuntimeActions: ['prepare_retry_outcome_recovery_execution_plan'],
      forbiddenRuntimeActions: ['additional_agentrunner_retry', 'agentrunner_retry', 'runner_recovery_auto_retry'],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_recovery_execution_plan_only_no_retry',
      evidence: [],
      generatedAt: Date.now(),
    })
    mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan.mockResolvedValueOnce(plan)

    const response = await GET(
      new Request(
        'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-recovery-execution-plans?projectId=prj_1&recoveryApprovalId=papr_retry_outcome',
      ),
      {
        params: Promise.resolve({
          gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-recovery-execution-plans'],
        }),
      },
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ plan })
    expect(mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_retry_outcome',
    })
  })

  it('does not claim unrelated replay gate routes', async () => {
    const response = await GET(new Request('http://localhost/api/agentops/graphs/replay/dry-run'), {
      params: Promise.resolve({ gate: ['dry-run'] }),
    })
    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'GRAPH_RUNTIME_ROUTE_NOT_FOUND', message: 'Replay gate route not found' },
    })
  })

  it('dispatches lifecycle recovery approval requests', async () => {
    const approval = {
      id: 'crcrrlra_papr_recovery',
      projectId: 'prj_1',
      approvalId: 'papr_recovery',
      approvalStatus: 'REQUESTED',
      approvalVersion: 1,
      recoveryPlanId: 'crcrrlrp_run_1',
      recoveryPlanStatus: 'ready',
      recoveryPlanKind: 'manual_recovery',
      lifecycleCompletionVerificationId: 'crcrrlcv_run_1',
      runId: 'run_1',
      recoveryRequired: true,
      requestedBy: 'operator',
      reason: 'Authorize manual recovery review.',
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_approval_only_no_retry',
      forbiddenRuntimeActions: ['agentrunner_retry'],
      requestedAt: 3,
    }
    mocks.requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval.mockResolvedValueOnce({
      approval,
      created: true,
    })

    const response = await POST(
      jsonRequest({
        projectId: 'prj_1',
        approvalId: 'papr_resume',
        requestedBy: 'operator',
        reason: 'Authorize manual recovery review.',
      }),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-approvals'] }) },
    )

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toEqual({ approval, created: true })
    expect(mocks.requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApproval).toHaveBeenCalledWith({
      projectId: 'prj_1',
      approvalId: 'papr_resume',
      requestedBy: 'operator',
      reason: 'Authorize manual recovery review.',
    })
  })

  it('dispatches lifecycle recovery retry outcome approval requests', async () => {
    const approval = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApprovalRecordSchema.parse({
      id: 'crcrrlrroa_papr_retry_outcome',
      projectId: 'prj_1',
      approvalId: 'papr_retry_outcome',
      approvalStatus: 'REQUESTED',
      approvalVersion: 1,
      retryOutcomePlanId: 'crcrrlrrop_run_retry',
      retryOutcomePlanStatus: 'ready',
      retryOutcomePlanKind: 'manual_retry_recovery',
      recommendedAction: 'open_manual_retry_recovery_review',
      retryLifecycleCompletionVerificationId: 'crcrrlrrlcv_run_retry',
      retryRunId: 'run_retry',
      recoveryRequired: true,
      requestedBy: 'operator',
      reason: 'Retry failed; request manual recovery review.',
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_approval_only_no_retry',
      forbiddenRuntimeActions: ['additional_agentrunner_retry', 'runner_recovery_auto_retry', 'runner_recovery_auto_requeue', 'langgraph_adapter'],
      requestedAt: 3,
    })
    mocks.requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApproval.mockResolvedValueOnce({
      approval,
      created: true,
    })

    const response = await POST(
      jsonRequest({
        projectId: 'prj_1',
        recoveryApprovalId: 'papr_recovery',
        requestedBy: 'operator',
        reason: 'Retry failed; request manual recovery review.',
      }),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-approvals'] }) },
    )

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toEqual({ approval, created: true })
    expect(mocks.requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApproval).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
      requestedBy: 'operator',
      reason: 'Retry failed; request manual recovery review.',
    })
  })

  it('dispatches lifecycle recovery mutation requests', async () => {
    const result = {
      id: 'crcrrlrm_evt_1',
      projectId: 'prj_1',
      status: 'executed',
      recoveryMutationDryRunId: 'crcrrlrmdr_plan_1',
      recoveryMutationDryRunStatus: 'ready',
      recoveryMutationIdempotencyKey: 'recovery_mutation_key',
      recoveryExecutionPlanId: 'crcrrlrep_plan_1',
      recoveryApprovalId: 'papr_recovery',
      recoveryApprovalStatus: 'APPROVED',
      recoveryPlanId: 'crcrrlrp_run_1',
      lifecycleCompletionVerificationId: 'crcrrlcv_run_1',
      runId: 'run_1',
      auditEventId: 'evt_1',
      outboxId: 'outbox_1',
      executedWrites: 2,
      writeOrder: ['verify_recovery_mutation_dry_run_ready', 'append_manual_recovery_requested_event'],
      recoveryMutationMode: 'record_manual_recovery_intent_only_no_retry',
      forbiddenRuntimeActions: ['agentrunner_retry'],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_mutation_intent_only_no_retry',
      evidence: [],
      executedAt: 1,
    }
    mocks.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutation.mockResolvedValueOnce(result)

    const response = await POST(
      new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-mutations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: 'prj_1',
          recoveryApprovalId: 'papr_recovery',
          expectedIdempotencyKey: 'recovery_mutation_key',
          executedBy: 'operator',
          confirmRecoveryIntent: true,
          reason: 'Record recovery intent.',
        }),
      }),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-mutations'] }) },
    )

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toEqual({ result })
    expect(mocks.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryMutation).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
      expectedIdempotencyKey: 'recovery_mutation_key',
      executedBy: 'operator',
      confirmRecoveryIntent: true,
      reason: 'Record recovery intent.',
    })
  })

  it('dispatches lifecycle recovery retry mutation requests', async () => {
    const result = {
      id: 'crcrrlrrm_evt_1',
      projectId: 'prj_1',
      status: 'executed',
      retryMutationDryRunId: 'crcrrlrrmdr_plan_1',
      retryMutationDryRunStatus: 'ready',
      retryMutationIdempotencyKey: 'retry_mutation_key',
      retryExecutionPlanId: 'crcrrlrrep_plan_1',
      retryExecutionIdempotencyKey: 'retry_execution_key',
      recoveryMutationAuditEventId: 'evt_recovery',
      recoveryMutationOutboxId: 'outbox_recovery',
      recoveryApprovalId: 'papr_recovery',
      recoveryPlanId: 'crcrrlrp_run_1',
      lifecycleCompletionVerificationId: 'crcrrlcv_run_1',
      runId: 'run_1',
      auditEventId: 'evt_retry',
      outboxId: 'outbox_retry',
      executedWrites: 2,
      writeOrder: ['verify_retry_mutation_dry_run_ready', 'append_manual_retry_requested_event'],
      retryMutationMode: 'record_manual_retry_intent_only_no_retry',
      forbiddenRuntimeActions: ['agentrunner_retry'],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_mutation_intent_only_no_retry',
      evidence: [],
      executedAt: 1,
    }
    mocks.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation.mockResolvedValueOnce(result)

    const response = await POST(
      new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-mutations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: 'prj_1',
          recoveryApprovalId: 'papr_recovery',
          expectedIdempotencyKey: 'retry_mutation_key',
          executedBy: 'operator',
          confirmRetryIntent: true,
          reason: 'Record retry intent.',
        }),
      }),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-retry-mutations'] }) },
    )

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toEqual({ result })
    expect(mocks.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryMutation).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
      expectedIdempotencyKey: 'retry_mutation_key',
      executedBy: 'operator',
      confirmRetryIntent: true,
      reason: 'Record retry intent.',
    })
  })

  it('dispatches lifecycle recovery retry execution adapter requests', async () => {
    const result = {
      id: 'crcrrlrrea_evt_1',
      projectId: 'prj_1',
      status: 'executed',
      retryExecutionGateId: 'crcrrlrreg_1',
      retryExecutionGateStatus: 'ready',
      retryExecutionIdempotencyKey: 'retry_execution_key',
      retryExecutionStartedIdempotencyKey: 'checkpoint.restore.runtime_runner.lifecycle_recovery.retry_execution_started:retry_execution_key',
      retryMutationAuditEventId: 'evt_retry',
      retryMutationOutboxId: 'outbox_retry',
      retryExecutionPlanId: 'crcrrlrrep_plan_1',
      sourceRunId: 'run_failed_1',
      retryRunId: 'run_retry_1',
      conversationId: 'conv_1',
      agentId: 'agent_1',
      triggerMessageId: 'msg_1',
      retryExecutionMode: 'call_agentrunner_run_for_manual_retry',
      retryRunArgs: {
        agentId: 'agent_1',
        conversationId: 'conv_1',
        triggerMessageId: 'msg_1',
        overridePrompt: 'Retry checkpoint restore runtime runner lifecycle recovery from verified retry intent evidence.',
      },
      auditEventId: 'evt_retry_execution',
      outboxId: 'outbox_retry_execution',
      executedWrites: 2,
      writeOrder: ['verify_retry_execution_gate_ready', 'call_agentrunner_run_for_manual_retry'],
      killSwitchConfirmed: true,
      forbiddenRuntimeActions: ['runner_queue_mutation'],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_execution_adapter_agentrunner_run_only',
      evidence: [],
      executedAt: 1,
    }
    mocks.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter.mockResolvedValueOnce(result)

    const response = await POST(
      new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-executions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: 'prj_1',
          approvalId: 'papr_recovery',
          expectedIdempotencyKey: 'checkpoint.restore.runtime_runner.lifecycle_recovery.retry_execution_started:retry_execution_key',
          executedBy: 'operator',
          confirmRetryExecution: true,
          reason: 'Start controlled retry.',
        }),
      }),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-retry-executions'] }) },
    )

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toEqual({ result })
    expect(mocks.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionAdapter).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
      expectedIdempotencyKey: 'checkpoint.restore.runtime_runner.lifecycle_recovery.retry_execution_started:retry_execution_key',
      executedBy: 'operator',
      confirmRetryExecution: true,
      reason: 'Start controlled retry.',
    })
  })

  it('dispatches lifecycle recovery retry outcome mutation adapter requests', async () => {
    const result = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapterResultSchema.parse({
      id: 'crcrrlrroma_evt_1',
      projectId: 'prj_1',
      status: 'executed',
      retryOutcomeMutationIdempotencyKey: 'retry_outcome_mutation_key',
      retryOutcomeRecoveryExecutionPlanId: 'crcrrlrreplan_1',
      retryOutcomeRecoveryExecutionIdempotencyKey: 'retry_outcome_recovery_execution_key',
      retryOutcomeApprovalId: 'papr_recovery',
      retryOutcomeApprovalStatus: 'APPROVED',
      retryOutcomeApprovalVersion: 1,
      retryOutcomePlanId: 'crcrrlrro_plan_1',
      retryOutcomePlanStatus: 'ready',
      retryOutcomePlanKind: 'manual_retry_recovery',
      retryOutcomeRecommendedAction: 'open_manual_retry_recovery_review',
      retryLifecycleCompletionVerificationId: 'crcrrlrlcv_1',
      retryRunId: 'run_retry_1',
      recoveryRequired: true,
      retryOutcomeMutationMode: 'record_manual_retry_outcome_recovery_request_only_no_retry',
      auditEventId: 'evt_retry_outcome_mutation',
      outboxId: 'outbox_retry_outcome_mutation',
      executedWrites: 2,
      writeOrder: [
        'verify_retry_outcome_recovery_execution_plan_ready',
        'verify_retry_outcome_recovery_mutation_idempotency',
        'append_manual_retry_outcome_recovery_requested_event',
        'enqueue_manual_retry_outcome_recovery_evidence',
        'verify_retry_outcome_recovery_mutation_result',
      ],
      forbiddenRuntimeActions: ['agentrunner_retry', 'langgraph_adapter'],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_mutation_intent_only_no_retry',
      evidence: [],
      executedAt: 1,
    })
    mocks.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapter.mockResolvedValueOnce(result)

    const response = await POST(
      new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-mutations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: 'prj_1',
          recoveryApprovalId: 'papr_recovery',
          expectedIdempotencyKey: 'retry_outcome_mutation_key',
          executedBy: 'operator',
          confirmRetryOutcomeMutation: true,
          reason: 'Request retry outcome recovery.',
        }),
      }),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-mutations'] }) },
    )

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toEqual({ result })
    expect(mocks.executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutationAdapter).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
      expectedIdempotencyKey: 'retry_outcome_mutation_key',
      executedBy: 'operator',
      confirmRetryOutcomeMutation: true,
      reason: 'Request retry outcome recovery.',
    })
  })

  it('dispatches lifecycle recovery retry outcome post-mutation verification requests', async () => {
    const verification = CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerificationSchema.parse({
      id: 'crcrrlromv_1',
      projectId: 'prj_1',
      status: 'ready',
      issueCount: 0,
      blockedReasons: [],
      retryOutcomeMutationDryRunId: 'crcrrlromdr_1',
      retryOutcomeMutationDryRunStatus: 'ready',
      retryOutcomeMutationIdempotencyKey: 'retry_outcome_mutation_key',
      retryOutcomeRecoveryExecutionPlanId: 'crcrrlrreplan_1',
      retryOutcomeRecoveryExecutionIdempotencyKey: 'retry_outcome_recovery_execution_key',
      retryOutcomeApprovalId: 'papr_recovery',
      retryOutcomeApprovalStatus: 'APPROVED',
      retryOutcomeApprovalVersion: 1,
      retryOutcomePlanId: 'crcrrlrro_plan_1',
      retryOutcomePlanStatus: 'ready',
      retryOutcomePlanKind: 'manual_retry_recovery',
      retryOutcomeRecommendedAction: 'open_manual_retry_recovery_review',
      retryLifecycleCompletionVerificationId: 'crcrrlrlcv_1',
      retryRunId: 'run_retry_1',
      auditEventId: 'evt_retry_outcome_mutation',
      outboxId: 'outbox_retry_outcome_mutation',
      graphProjectionStatus: 'executed',
      checks: [
        {
          id: 'retry-outcome-mutation-audit-event-present',
          status: 'pass',
          detail: 'Retry outcome audit event evt_retry_outcome_mutation exists.',
          evidenceId: 'evt_retry_outcome_mutation',
        },
        {
          id: 'retry-outcome-mutation-audit-event-type-valid',
          status: 'pass',
          detail: 'Retry outcome audit event evt_retry_outcome_mutation is checkpoint.restore.runtime_runner.lifecycle_recovery.retry_outcome_requested.',
          evidenceId: 'evt_retry_outcome_mutation',
        },
        {
          id: 'retry-outcome-mutation-outbox-present',
          status: 'pass',
          detail: 'Retry outcome outbox outbox_retry_outcome_mutation exists for event evt_retry_outcome_mutation.',
          evidenceId: 'outbox_retry_outcome_mutation',
        },
        {
          id: 'retry-outcome-mutation-payload-complete',
          status: 'pass',
          detail: 'Retry outcome dry-run payload is complete.',
          evidenceId: 'evt_retry_outcome_mutation',
        },
        {
          id: 'graph-projection-executed',
          status: 'pass',
          detail: 'Graph projection reports the retry outcome mutation as executed.',
          evidenceId: 'evt_retry_outcome_mutation',
        },
        {
          id: 'runner-retry-still-forbidden',
          status: 'pass',
          detail: 'Agent runner retry remains forbidden.',
          evidenceId: null,
        },
        {
          id: 'queue-lease-still-forbidden',
          status: 'pass',
          detail: 'Queue and lease mutations remain forbidden.',
          evidenceId: null,
        },
        {
          id: 'langgraph-still-forbidden',
          status: 'pass',
          detail: 'LangGraph adapter remains forbidden.',
          evidenceId: null,
        },
      ],
      forbiddenRuntimeActions: ['agentrunner_retry', 'runner_queue_mutation', 'task_lease_mutation', 'worker_lease_mutation', 'project_event_dispatch_write', 'project_outbox_write', 'langgraph_adapter', 'node_retry', 'remote_runner_execution'],
      executionPolicy: 'checkpoint_restore_runtime_runner_lifecycle_recovery_retry_outcome_post_mutation_verify_only_no_retry',
      evidence: [],
      generatedAt: 1,
    })
    mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification.mockResolvedValueOnce(verification)

    const response = await GET(
      new Request(
        'http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-post-mutation-verifications?projectId=prj_1&recoveryApprovalId=papr_recovery',
      ),
      { params: Promise.resolve({ gate: ['checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-post-mutation-verifications'] }) },
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ verification })
    expect(mocks.getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePostMutationVerification).toHaveBeenCalledWith({
      projectId: 'prj_1',
      recoveryApprovalId: 'papr_recovery',
    })
  })

  it('does not claim unrelated replay gate post routes', async () => {
    const response = await POST(jsonRequest({ projectId: 'prj_1' }), {
      params: Promise.resolve({ gate: ['dry-run'] }),
    })
    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'GRAPH_RUNTIME_ROUTE_NOT_FOUND', message: 'Replay gate route not found' },
    })
  })
})

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-approvals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}
