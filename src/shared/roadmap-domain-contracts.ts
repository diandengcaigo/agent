import { z } from 'zod'

export const RoadmapTaskStatusSchema = z.enum([
  'DRAFT',
  'READY',
  'WAITING_DEPENDENCY',
  'BLOCKED',
  'RUNNING',
  'REVIEW_REQUIRED',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
])

export const TaskBoardColumnSchema = z.enum([
  'backlog',
  'ready',
  'running',
  'blocked',
  'review',
  'done',
  'failed',
])

export const RoadmapTaskRoleSchema = z.enum(['pm', 'architect', 'developer', 'reviewer', 'qa'])

export const RiskLevelSchema = z.enum(['low', 'medium', 'high'])

export const EvidenceRefSchema = z.object({
  kind: z.enum(['event', 'run', 'artifact', 'tool_invocation', 'approval', 'checkpoint', 'handoff']),
  id: z.string().min(1),
  label: z.string().min(1).optional(),
})

export const ProjectTaskContractSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  title: z.string().min(1),
  description: z.string().nullable(),
  status: RoadmapTaskStatusSchema,
  kind: z.string().min(1),
  assigneeAgentId: z.string().min(1).nullable(),
  role: RoadmapTaskRoleSchema,
  acceptanceCriteria: z.array(z.string()),
  expectedArtifacts: z.array(z.string()),
  leaseOwner: z.string().min(1).nullable(),
  leaseExpiresAt: z.number().int().nullable(),
  version: z.number().int().positive(),
  createdAt: z.number().int(),
  updatedAt: z.number().int(),
  completedAt: z.number().int().nullable(),
})

export const RunProjectionSchema = z.object({
  runId: z.string().min(1),
  status: z.enum(['created', 'queued', 'running', 'waiting_approval', 'complete', 'failed', 'aborted', 'cancelled', 'finalized']),
  agentId: z.string().min(1),
  startedAt: z.number().int().nullable(),
  endedAt: z.number().int().nullable(),
  error: z.string().nullable(),
})

export const TaskBoardItemSchema = ProjectTaskContractSchema.extend({
  column: TaskBoardColumnSchema,
  priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
  blocker: z
    .object({
      reason: z.string().min(1),
      evidence: z.array(EvidenceRefSchema).default([]),
    })
    .nullable(),
  runProjection: RunProjectionSchema.nullable(),
  reviewState: z.enum(['none', 'requested', 'approved', 'rejected', 'needs_evidence']).default('none'),
  evidence: z.array(EvidenceRefSchema).default([]),
  nextAction: z.string().min(1),
})

export const TaskPlanStepSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  status: z.enum(['pending', 'running', 'blocked', 'complete', 'failed']).default('pending'),
  requiredInputs: z.array(z.string()).default([]),
  acceptanceCriteria: z.array(z.string()).default([]),
})

export const TaskPlanContractSchema = z.object({
  taskId: z.string().min(1),
  objective: z.string().min(1),
  steps: z.array(TaskPlanStepSchema),
  dependencies: z.array(z.string()).default([]),
  risk: RiskLevelSchema.default('low'),
  stopCondition: z.string().min(1),
  version: z.number().int().positive(),
})

export const ReviewResultContractSchema = z.object({
  taskId: z.string().min(1),
  decision: z.enum(['approved', 'rejected', 'needs_evidence']),
  reviewerId: z.string().min(1),
  requiredEvidence: z.array(z.string()).default([]),
  testResultArtifactIds: z.array(z.string()).default([]),
  comments: z.string().nullable(),
  createdAt: z.number().int(),
})

export const ReviewQueueItemSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  taskId: z.string().min(1),
  taskTitle: z.string().min(1),
  taskStatus: RoadmapTaskStatusSchema,
  status: z.enum(['pending', 'approved', 'rejected', 'retry_requested', 'merged']),
  risk: RiskLevelSchema,
  changedFiles: z.array(z.string()).default([]),
  diffSummary: z.string().nullable(),
  riskNotes: z.string().nullable(),
  testResultArtifactId: z.string().min(1).nullable(),
  artifactIds: z.array(z.string()).default([]),
  pendingApprovalIds: z.array(z.string()).default([]),
  evidence: z.array(EvidenceRefSchema).default([]),
  createdAt: z.number().int(),
  decidedAt: z.number().int().nullable(),
  decidedBy: z.string().min(1).nullable(),
})

export const ArtifactContractSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  taskId: z.string().min(1).nullable(),
  title: z.string().min(1),
  kind: z.enum(['plan', 'code', 'test_report', 'review', 'document', 'other']),
  provenance: z.array(EvidenceRefSchema).default([]),
  validationState: z.enum(['unvalidated', 'valid', 'invalid', 'superseded']),
  createdAt: z.number().int(),
})

export const ApprovalContractSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  taskId: z.string().min(1).nullable(),
  action: z.string().min(1),
  risk: RiskLevelSchema,
  status: z.enum(['requested', 'approved', 'rejected', 'expired', 'executed', 'cancelled']),
  requestedBy: z.string().min(1),
  decidedBy: z.string().min(1).nullable(),
  evidence: z.array(EvidenceRefSchema).default([]),
  createdAt: z.number().int(),
})

export const TaskDetailSchema = z.object({
  task: ProjectTaskContractSchema,
  plan: TaskPlanContractSchema.nullable(),
  runProjection: RunProjectionSchema.nullable(),
  review: ReviewResultContractSchema.nullable(),
  evidence: z.array(EvidenceRefSchema).default([]),
  events: z.array(EvidenceRefSchema).default([]),
  artifactIds: z.array(z.string()).default([]),
})

export const ApiErrorCodeSchema = z.enum([
  'VALIDATION_ERROR',
  'VERSION_CONFLICT',
  'POLICY_DENIED',
  'NOT_FOUND',
  'RETRYABLE_FAILURE',
  'DEPENDENCY_UNAVAILABLE',
  'UNKNOWN_ERROR',
])

export const ApiErrorEnvelopeSchema = z.object({
  error: z.object({
    code: ApiErrorCodeSchema,
    message: z.string().min(1),
    requestId: z.string().min(1).optional(),
    retryable: z.boolean().default(false),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
})

export const EndpointContractSchema = z.object({
  id: z.string().min(1),
  method: z.enum(['GET', 'POST', 'PATCH', 'DELETE']),
  path: z.string().min(1),
  purpose: z.string().min(1),
  requestSchema: z.string().min(1),
  responseSchema: z.string().min(1),
  errorSchema: z.literal('ApiErrorEnvelope'),
  permission: z.string().min(1),
  emitsEvent: z.string().min(1).nullable(),
  idempotency: z.enum(['none', 'required', 'recommended']),
})

export const ProjectTaskEventTypeSchema = z.enum([
  'task.created',
  'task.updated',
  'task.assigned',
  'task.claimed',
  'task.blocked',
  'task.review_requested',
  'task.review_resolved',
  'task.completed',
  'task.cancelled',
])

export const ProjectTaskEventPayloadSchema = z.object({
  taskId: z.string().min(1),
  type: ProjectTaskEventTypeSchema,
  expectedVersion: z.number().int().positive().optional(),
  patch: z.record(z.string(), z.unknown()).default({}),
  evidence: z.array(EvidenceRefSchema).default([]),
})

export const ReducerContractSchema = z.object({
  eventType: ProjectTaskEventTypeSchema,
  target: z.enum(['project_tasks', 'task_board_projection', 'task_detail_projection']),
  idempotencyKeyRequired: z.boolean(),
  staleVersionBehavior: z.enum(['reject', 'ignore', 'merge']),
})

export const PolicyDecisionSchema = z.object({
  actor: z.object({
    type: z.enum(['user', 'agent', 'system', 'tool']),
    id: z.string().min(1).nullable(),
  }),
  action: z.string().min(1),
  resource: z.object({
    type: z.string().min(1),
    id: z.string().min(1).nullable(),
  }),
  risk: RiskLevelSchema,
  decision: z.enum(['allow', 'require_approval', 'deny']),
  requiredApproval: z
    .object({
      reason: z.string().min(1),
      expiresAt: z.number().int().nullable(),
    })
    .nullable(),
  auditFields: z.record(z.string(), z.unknown()).default({}),
})

export const ProjectMemoryScopeSchema = z.enum(['global', 'project'])

export const ProjectMemoryNodeSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1).nullable(),
  scope: ProjectMemoryScopeSchema,
  kind: z.enum(['fact', 'decision', 'artifact', 'preference', 'entity', 'skill_evidence']),
  title: z.string().min(1),
  summary: z.string().min(1),
  sourceEvidence: z.array(EvidenceRefSchema).default([]),
  inheritedFromGlobal: z.boolean().default(false),
  confidence: z.number().min(0).max(1),
  updatedAt: z.number().int(),
})

export const CapabilityCardSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  capabilityType: z.enum(['skill', 'subagent', 'automation', 'tool', 'skip']),
  description: z.string().min(1),
  stableInputs: z.array(z.string()).default([]),
  clearOutputs: z.array(z.string()).default([]),
  recurrenceEvidence: z.array(EvidenceRefSchema).default([]),
  confidence: z.enum(['low', 'medium', 'high']),
  validation: z.string().min(1),
})

export const AgentDraftRecordSchema = z.object({
  id: z.string().min(1),
  source: z.enum(['user_create_agent', 'queue_gap', 'manual_admin']),
  requestedCapability: z.string().min(1),
  proposedAgentName: z.string().min(1),
  roleBoundary: z.string().min(1),
  requiredTools: z.array(z.string()).default([]),
  requiredMemoryScopes: z.array(ProjectMemoryScopeSchema).default(['project']),
  approvalState: z.enum(['draft', 'needs_user_approval', 'approved', 'rejected']),
  createdAt: z.number().int(),
})

export const ToolManifestContractSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  source: z.enum(['npm', 'github', 'mcp', 'local', 'custom']),
  adapterBoundary: z.string().min(1),
  permissions: z.array(z.string()).default([]),
  risk: RiskLevelSchema,
  healthCheck: z.string().min(1),
  owner: z.string().min(1),
})

export const RunnerSchedulerCandidateSchema = z.object({
  workerId: z.string().min(1),
  workerName: z.string().min(1),
  status: z.enum(['online', 'busy', 'standby', 'offline', 'private']),
  score: z.number().int().min(0).max(100),
  fit: z.enum(['strong', 'usable', 'blocked']),
  reasons: z.array(z.string()).default([]),
  activeLeaseCount: z.number().int().min(0),
  currentTaskId: z.string().min(1).nullable(),
  lastHeartbeatAt: z.number().int().nullable(),
})

export const RunnerSchedulerQueueItemSchema = z.object({
  taskId: z.string().min(1),
  projectId: z.string().min(1),
  title: z.string().min(1),
  status: RoadmapTaskStatusSchema,
  requiredCapabilities: z.array(z.string()).default([]),
  leaseOwner: z.string().min(1).nullable(),
  leaseExpiresAt: z.number().int().nullable(),
  candidates: z.array(RunnerSchedulerCandidateSchema).default([]),
  recommendedWorkerId: z.string().min(1).nullable(),
  schedulingState: z.enum(['ready', 'leased', 'blocked', 'no_capacity']),
  nextAction: z.string().min(1),
})

export const RunnerSchedulerSnapshotSchema = z.object({
  generatedAt: z.number().int(),
  summary: z.object({
    workers: z.number().int().min(0),
    online: z.number().int().min(0),
    busy: z.number().int().min(0),
    activeLeases: z.number().int().min(0),
    queuedTasks: z.number().int().min(0),
    noCapacityTasks: z.number().int().min(0),
  }),
  queue: z.array(RunnerSchedulerQueueItemSchema),
})

export const AutopilotTriageIssueSchema = z.object({
  id: z.string().min(1),
  source: z.enum(['project_task', 'worker_lease', 'agent_run', 'tool_invocation']),
  sourceId: z.string().min(1),
  projectId: z.string().min(1).nullable(),
  title: z.string().min(1),
  classification: z.enum(['failed_task', 'expired_lease', 'failed_run', 'failed_tool', 'blocked_task']),
  risk: RiskLevelSchema,
  strategy: z.enum(['manual_review', 'requeue_task', 'release_lease', 'retry_run', 'collect_evidence']),
  evidence: z.array(EvidenceRefSchema).default([]),
  nextAction: z.string().min(1),
  createdAt: z.number().int(),
})

export const AutopilotTriageSnapshotSchema = z.object({
  generatedAt: z.number().int(),
  summary: z.object({
    issues: z.number().int().min(0),
    lowRisk: z.number().int().min(0),
    mediumRisk: z.number().int().min(0),
    highRisk: z.number().int().min(0),
    manualReview: z.number().int().min(0),
    automaticEligible: z.number().int().min(0),
  }),
  issues: z.array(AutopilotTriageIssueSchema),
})

export const AutopilotActionCandidateSchema = z.object({
  id: z.string().min(1),
  issueId: z.string().min(1),
  projectId: z.string().min(1).nullable(),
  action: z.enum([
    'open_recovery',
    'release_expired_leases',
    'requeue_failed_tasks',
    'retry_run',
    'collect_evidence',
    'manual_review',
  ]),
  risk: RiskLevelSchema,
  gateDecision: z.enum(['dry_run_only', 'requires_human_approval', 'blocked']),
  reason: z.string().min(1),
  targetEndpoint: z.string().min(1).nullable(),
  sideEffect: z.enum(['none', 'project_recovery_write', 'run_retry', 'tool_retry']),
  evidence: z.array(EvidenceRefSchema).default([]),
  nextStep: z.string().min(1),
})

export const AutopilotActionGateSnapshotSchema = z.object({
  generatedAt: z.number().int(),
  summary: z.object({
    candidates: z.number().int().min(0),
    dryRunOnly: z.number().int().min(0),
    requiresApproval: z.number().int().min(0),
    blocked: z.number().int().min(0),
  }),
  candidates: z.array(AutopilotActionCandidateSchema),
})

export const AutopilotApprovalGateItemSchema = z.object({
  candidate: AutopilotActionCandidateSchema,
  approvalId: z.string().min(1).nullable(),
  approvalStatus: z.enum(['REQUESTED', 'APPROVED', 'REJECTED', 'EXECUTED', 'EXPIRED', 'CANCELLED']).nullable(),
  canCreateApproval: z.boolean(),
  blockedReason: z.string().min(1).nullable(),
})

export const AutopilotApprovalGateSnapshotSchema = z.object({
  generatedAt: z.number().int(),
  summary: z.object({
    candidates: z.number().int().min(0),
    alreadyRequested: z.number().int().min(0),
    creatable: z.number().int().min(0),
    blocked: z.number().int().min(0),
  }),
  items: z.array(AutopilotApprovalGateItemSchema),
})

export const AutopilotRecoveryExecutionCandidateSchema = z.object({
  approvalId: z.string().min(1),
  projectId: z.string().min(1),
  taskId: z.string().min(1).nullable(),
  approvalStatus: z.enum(['REQUESTED', 'APPROVED', 'REJECTED', 'EXECUTED', 'EXPIRED', 'CANCELLED']),
  approvalVersion: z.number().int().positive(),
  action: z.enum(['release_expired_leases', 'requeue_failed_tasks', 'retry_run', 'collect_evidence', 'manual_review', 'unsupported']),
  risk: RiskLevelSchema,
  canExecute: z.boolean(),
  blockedReason: z.string().min(1).nullable(),
  reason: z.string().min(1),
  evidence: z.array(EvidenceRefSchema).default([]),
  createdAt: z.number().int(),
  targetEndpoint: z.string().min(1).nullable(),
})

export const AutopilotRecoveryExecutionSnapshotSchema = z.object({
  generatedAt: z.number().int(),
  summary: z.object({
    approvals: z.number().int().min(0),
    executable: z.number().int().min(0),
    blocked: z.number().int().min(0),
    alreadyExecuted: z.number().int().min(0),
  }),
  candidates: z.array(AutopilotRecoveryExecutionCandidateSchema),
})

export const AutopilotRecoveryExecutionResultSchema = z.object({
  candidate: AutopilotRecoveryExecutionCandidateSchema,
  approval: z.object({
    id: z.string().min(1),
    status: z.enum(['EXECUTED']),
    version: z.number().int().positive(),
  }),
  decision: z.object({
    id: z.string().min(1),
    action: z.enum(['release_expired_leases', 'requeue_failed_tasks']),
    status: z.enum(['applied', 'noop', 'failed']),
  }),
  affectedTaskIds: z.array(z.string()).default([]),
})

export const GraphRunContractSchema = z.object({
  id: z.string().min(1),
  graphName: z.string().min(1),
  plannerNode: z.string().min(1),
  executorNodes: z.array(z.string()).default([]),
  routerNode: z.string().min(1),
  humanGateNodes: z.array(z.string()).default([]),
  status: z.enum(['draft', 'ready', 'running', 'waiting_human', 'complete', 'failed']),
  checkpointId: z.string().min(1).nullable(),
})

export const GraphRunNodeSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  nodeType: z.enum(['planner', 'executor', 'tool_router', 'human_gate', 'checkpoint']),
  status: z.enum(['pending', 'running', 'waiting_human', 'blocked', 'complete', 'failed']),
  source: z.enum(['project', 'task', 'approval', 'checkpoint', 'synthetic']),
  sourceId: z.string().min(1).nullable(),
  detail: z.string().min(1),
  evidence: z.array(EvidenceRefSchema).default([]),
})

export const GraphRunEdgeSchema = z.object({
  id: z.string().min(1),
  fromNodeId: z.string().min(1),
  toNodeId: z.string().min(1),
  edgeType: z.enum(['plan_to_task', 'dependency', 'task_to_human_gate', 'task_to_checkpoint', 'router_to_task']),
  guard: z.string().min(1),
})

export const GraphRunProjectionSchema = GraphRunContractSchema.extend({
  projectId: z.string().min(1),
  projectName: z.string().min(1),
  rootTaskId: z.string().min(1).nullable(),
  nodes: z.array(GraphRunNodeSchema),
  edges: z.array(GraphRunEdgeSchema),
  savedDraftCount: z.number().int().min(0).default(0),
  latestSavedDraftEventId: z.string().min(1).nullable().default(null),
  latestSavedAt: z.number().int().nullable().default(null),
  draftReviewCount: z.number().int().min(0).default(0),
  latestDraftReviewApprovalId: z.string().min(1).nullable().default(null),
  latestDraftReviewStatus: z.enum(['REQUESTED', 'APPROVED', 'REJECTED', 'EXECUTED', 'EXPIRED', 'CANCELLED']).nullable().default(null),
  runtimePlanCompileStatus: z.enum(['ready', 'blocked']).default('blocked'),
  runtimePlanCompileIssueCount: z.number().int().min(0).default(0),
  runtimePlanCompileApprovalId: z.string().min(1).nullable().default(null),
  checkpointReplayPreviewStatus: z.enum(['ready', 'blocked']).default('blocked'),
  checkpointReplayPreviewIssueCount: z.number().int().min(0).default(0),
  checkpointReplayPreviewCheckpointId: z.string().min(1).nullable().default(null),
  checkpointReplayApprovalStatus: z.enum(['none', 'requested', 'approved', 'blocked']).default('blocked'),
  checkpointReplayApprovalId: z.string().min(1).nullable().default(null),
  checkpointReplayExecutionCandidateStatus: z.enum(['none', 'ready', 'blocked']).default('none'),
  checkpointReplayExecutionCandidateApprovalId: z.string().min(1).nullable().default(null),
  checkpointReplayDryRunStatus: z.enum(['ready', 'blocked']).default('blocked'),
  checkpointReplayDryRunIssueCount: z.number().int().min(0).default(0),
  checkpointReplayDryRunApprovalId: z.string().min(1).nullable().default(null),
  checkpointReplayResumeApprovalStatus: z.enum(['none', 'requested', 'approved', 'blocked']).default('blocked'),
  checkpointReplayResumeApprovalId: z.string().min(1).nullable().default(null),
  checkpointReplayResumeExecutionGateStatus: z.enum(['none', 'ready', 'blocked']).default('blocked'),
  checkpointReplayResumeExecutionApprovalId: z.string().min(1).nullable().default(null),
  checkpointResumeAdapterSpikeStatus: z.enum(['ready', 'blocked']).default('blocked'),
  checkpointResumeAdapterSpikeIssueCount: z.number().int().min(0).default(0),
  checkpointResumeDecisionSchemaGateStatus: z.enum(['ready', 'blocked']).default('blocked'),
  checkpointResumeDecisionSchemaGateIssueCount: z.number().int().min(0).default(0),
  checkpointResumeWritePlanStatus: z.enum(['ready', 'blocked']).default('blocked'),
  checkpointResumeWritePlanIssueCount: z.number().int().min(0).default(0),
  checkpointResumeExecutionDryRunStatus: z.enum(['ready', 'blocked']).default('blocked'),
  checkpointResumeExecutionDryRunIssueCount: z.number().int().min(0).default(0),
  checkpointResumeMutationStatus: z.enum(['ready', 'blocked', 'executed']).default('blocked'),
  checkpointResumeMutationIssueCount: z.number().int().min(0).default(0),
  checkpointResumeMutationDecisionId: z.string().min(1).nullable().default(null),
  checkpointResumePostMutationVerifyStatus: z.enum(['ready', 'blocked']).default('blocked'),
  checkpointResumePostMutationVerifyIssueCount: z.number().int().min(0).default(0),
  checkpointResumePostMutationVerifyAuditEventId: z.string().min(1).nullable().default(null),
  checkpointResumeRestoreReadinessStatus: z.enum(['ready', 'blocked']).default('blocked'),
  checkpointResumeRestoreReadinessIssueCount: z.number().int().min(0).default(0),
  checkpointResumeRestoreReadinessCheckpointId: z.string().min(1).nullable().default(null),
  checkpointResumeRestoreExecutionPlanStatus: z.enum(['ready', 'blocked']).default('blocked'),
  checkpointResumeRestoreExecutionPlanIssueCount: z.number().int().min(0).default(0),
  checkpointResumeRestoreExecutionPlanIdempotencyKey: z.string().min(1).nullable().default(null),
  checkpointResumeRestoreMutationDryRunStatus: z.enum(['ready', 'blocked']).default('blocked'),
  checkpointResumeRestoreMutationDryRunIssueCount: z.number().int().min(0).default(0),
  checkpointResumeRestoreMutationDryRunIdempotencyKey: z.string().min(1).nullable().default(null),
  checkpointResumeRestoreMutationStatus: z.enum(['ready', 'blocked', 'executed']).default('blocked'),
  checkpointResumeRestoreMutationIssueCount: z.number().int().min(0).default(0),
  checkpointResumeRestoreMutationAuditEventId: z.string().min(1).nullable().default(null),
  checkpointResumeRestorePostMutationVerifyStatus: z.enum(['ready', 'blocked']).default('blocked'),
  checkpointResumeRestorePostMutationVerifyIssueCount: z.number().int().min(0).default(0),
  checkpointResumeRestorePostMutationVerifyAuditEventId: z.string().min(1).nullable().default(null),
  nextAction: z.string().min(1),
  blockedReason: z.string().min(1).nullable(),
  generatedAt: z.number().int(),
})

export const GraphRuntimeGateSnapshotSchema = z.object({
  generatedAt: z.number().int(),
  summary: z.object({
    graphs: z.number().int().min(0),
    nodes: z.number().int().min(0),
    waitingHuman: z.number().int().min(0),
    blocked: z.number().int().min(0),
    checkpoints: z.number().int().min(0),
    savedDrafts: z.number().int().min(0),
    draftReviews: z.number().int().min(0),
    runtimePlanCompileReady: z.number().int().min(0),
    runtimePlanCompileBlocked: z.number().int().min(0),
    checkpointReplayPreviewReady: z.number().int().min(0),
    checkpointReplayPreviewBlocked: z.number().int().min(0),
    checkpointReplayApprovalRequested: z.number().int().min(0),
    checkpointReplayApprovalApproved: z.number().int().min(0),
    checkpointReplayApprovalBlocked: z.number().int().min(0),
    checkpointReplayExecutionCandidateReady: z.number().int().min(0),
    checkpointReplayExecutionCandidateBlocked: z.number().int().min(0),
    checkpointReplayDryRunReady: z.number().int().min(0),
    checkpointReplayDryRunBlocked: z.number().int().min(0),
    checkpointReplayResumeApprovalRequested: z.number().int().min(0),
    checkpointReplayResumeApprovalApproved: z.number().int().min(0),
    checkpointReplayResumeApprovalBlocked: z.number().int().min(0),
    checkpointReplayResumeExecutionGateReady: z.number().int().min(0),
    checkpointReplayResumeExecutionGateBlocked: z.number().int().min(0),
    checkpointResumeAdapterSpikeReady: z.number().int().min(0),
    checkpointResumeAdapterSpikeBlocked: z.number().int().min(0),
    checkpointResumeDecisionSchemaGateReady: z.number().int().min(0),
    checkpointResumeDecisionSchemaGateBlocked: z.number().int().min(0),
    checkpointResumeWritePlanReady: z.number().int().min(0),
    checkpointResumeWritePlanBlocked: z.number().int().min(0),
    checkpointResumeExecutionDryRunReady: z.number().int().min(0),
    checkpointResumeExecutionDryRunBlocked: z.number().int().min(0),
    checkpointResumeMutationReady: z.number().int().min(0),
    checkpointResumeMutationBlocked: z.number().int().min(0),
    checkpointResumeMutationExecuted: z.number().int().min(0),
    checkpointResumePostMutationVerifyReady: z.number().int().min(0),
    checkpointResumePostMutationVerifyBlocked: z.number().int().min(0),
    checkpointResumeRestoreReadinessReady: z.number().int().min(0),
    checkpointResumeRestoreReadinessBlocked: z.number().int().min(0),
    checkpointResumeRestoreExecutionPlanReady: z.number().int().min(0),
    checkpointResumeRestoreExecutionPlanBlocked: z.number().int().min(0),
    checkpointResumeRestoreMutationDryRunReady: z.number().int().min(0),
    checkpointResumeRestoreMutationDryRunBlocked: z.number().int().min(0),
    checkpointResumeRestoreMutationReady: z.number().int().min(0),
    checkpointResumeRestoreMutationBlocked: z.number().int().min(0),
    checkpointResumeRestoreMutationExecuted: z.number().int().min(0),
    checkpointResumeRestorePostMutationVerifyReady: z.number().int().min(0),
    checkpointResumeRestorePostMutationVerifyBlocked: z.number().int().min(0),
  }),
  graphs: z.array(GraphRunProjectionSchema),
})

export const GraphDraftRecordSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  graphId: z.string().min(1),
  graphVersion: z.number().int().positive(),
  savedBy: z.string().min(1),
  reason: z.string().min(1).nullable(),
  sourceEventId: z.string().min(1),
  savedAt: z.number().int(),
  graph: GraphRunProjectionSchema,
})

export const GraphDraftReviewRecordSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  graphId: z.string().min(1),
  graphVersion: z.number().int().positive(),
  graphDraftEventId: z.string().min(1),
  approvalId: z.string().min(1),
  approvalStatus: z.enum(['REQUESTED', 'APPROVED', 'REJECTED', 'EXECUTED', 'EXPIRED', 'CANCELLED']),
  requestedBy: z.string().min(1),
  reason: z.string().min(1).nullable(),
  sourceEventId: z.string().min(1).nullable(),
  requestedAt: z.number().int(),
})

export const RuntimePlanCompileCheckSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  status: z.enum(['pass', 'fail']),
  detail: z.string().min(1),
})

export const RuntimePlanShapeSchema = z.object({
  entryNodeId: z.string().min(1),
  nodeIds: z.array(z.string().min(1)),
  edgeIds: z.array(z.string().min(1)),
  humanGateNodeIds: z.array(z.string().min(1)),
  checkpointNodeIds: z.array(z.string().min(1)),
  executionPolicy: z.literal('compile_only_no_execution'),
})

export const RuntimePlanCompileResultSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  graphId: z.string().min(1),
  graphVersion: z.number().int().positive().nullable(),
  graphDraftEventId: z.string().min(1).nullable(),
  approvalId: z.string().min(1).nullable(),
  status: z.enum(['ready', 'blocked']),
  nodeCount: z.number().int().min(0),
  edgeCount: z.number().int().min(0),
  checks: z.array(RuntimePlanCompileCheckSchema),
  plan: RuntimePlanShapeSchema.nullable(),
})

export const CheckpointReplayPreviewIssueSchema = z.object({
  id: z.string().min(1),
  severity: z.enum(['info', 'warning', 'blocker']),
  detail: z.string().min(1),
})

export const CheckpointReplayPreviewStepSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  status: z.enum(['ready', 'blocked']),
  detail: z.string().min(1),
})

export const CheckpointReplayPreviewResultSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  checkpointId: z.string().min(1).nullable(),
  checkpointLabel: z.string().min(1).nullable(),
  checkpointEventOrdinal: z.number().int().nullable(),
  currentEventOrdinal: z.number().int().nullable(),
  status: z.enum(['ready', 'blocked']),
  compileStatus: z.enum(['ready', 'blocked']),
  compileApprovalId: z.string().min(1).nullable(),
  issueCount: z.number().int().min(0),
  issues: z.array(CheckpointReplayPreviewIssueSchema),
  steps: z.array(CheckpointReplayPreviewStepSchema),
  generatedAt: z.number().int(),
})

export const CheckpointReplayApprovalRecordSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  approvalId: z.string().min(1),
  approvalStatus: z.enum(['REQUESTED', 'APPROVED', 'REJECTED', 'EXECUTED', 'EXPIRED', 'CANCELLED']),
  approvalVersion: z.number().int().positive(),
  checkpointReplayPreviewId: z.string().min(1),
  checkpointId: z.string().min(1),
  compileApprovalId: z.string().min(1),
  requestedBy: z.string().min(1),
  reason: z.string().min(1).nullable(),
  requestedAt: z.number().int(),
})

export const CheckpointReplayExecutionCandidateSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  approvalId: z.string().min(1).nullable(),
  approvalStatus: z.enum(['REQUESTED', 'APPROVED', 'REJECTED', 'EXECUTED', 'EXPIRED', 'CANCELLED']).nullable(),
  approvalVersion: z.number().int().positive().nullable(),
  checkpointId: z.string().min(1).nullable(),
  compileApprovalId: z.string().min(1).nullable(),
  status: z.enum(['none', 'ready', 'blocked']),
  canExecute: z.boolean(),
  blockedReason: z.string().min(1).nullable(),
  targetAction: z.literal('checkpoint_resume'),
  targetEndpoint: z.string().min(1).nullable(),
  executionPolicy: z.literal('candidate_only_no_execution'),
  evidence: z.array(EvidenceRefSchema).default([]),
  createdAt: z.number().int().nullable(),
  generatedAt: z.number().int(),
})

export const CheckpointReplayDryRunImpactSchema = z.object({
  id: z.string().min(1),
  domain: z.enum(['checkpoint', 'event_cursor', 'runtime_plan', 'approval', 'runner_state']),
  status: z.enum(['simulated', 'blocked', 'unchanged']),
  detail: z.string().min(1),
  expectedWrites: z.number().int().min(0),
})

export const CheckpointReplayDryRunSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  candidateId: z.string().min(1),
  approvalId: z.string().min(1).nullable(),
  checkpointId: z.string().min(1).nullable(),
  status: z.enum(['ready', 'blocked']),
  issueCount: z.number().int().min(0),
  blockedReasons: z.array(z.string().min(1)).default([]),
  checkpointEventOrdinal: z.number().int().nullable(),
  currentEventOrdinal: z.number().int().nullable(),
  cursorDelta: z.number().int().nullable(),
  impacts: z.array(CheckpointReplayDryRunImpactSchema),
  executionPolicy: z.literal('dry_run_only_no_execution'),
  generatedAt: z.number().int(),
})

export const CheckpointReplayResumeApprovalRecordSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  approvalId: z.string().min(1),
  approvalStatus: z.enum(['REQUESTED', 'APPROVED', 'REJECTED', 'EXECUTED', 'EXPIRED', 'CANCELLED']),
  approvalVersion: z.number().int().positive(),
  checkpointReplayDryRunId: z.string().min(1),
  checkpointReplayCandidateId: z.string().min(1),
  candidateApprovalId: z.string().min(1),
  checkpointId: z.string().min(1),
  requestedBy: z.string().min(1),
  reason: z.string().min(1).nullable(),
  requestedAt: z.number().int(),
})

export const CheckpointReplayResumeExecutionGateSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  status: z.enum(['none', 'ready', 'blocked']),
  canEnterExecutionGate: z.boolean(),
  blockedReasons: z.array(z.string().min(1)).default([]),
  resumeApprovalId: z.string().min(1).nullable(),
  resumeApprovalStatus: z.enum(['REQUESTED', 'APPROVED', 'REJECTED', 'EXECUTED', 'EXPIRED', 'CANCELLED']).nullable(),
  expectedApprovalVersion: z.number().int().positive().nullable(),
  checkpointReplayDryRunId: z.string().min(1).nullable(),
  checkpointReplayCandidateId: z.string().min(1).nullable(),
  candidateApprovalId: z.string().min(1).nullable(),
  checkpointId: z.string().min(1).nullable(),
  targetAction: z.literal('checkpoint_resume'),
  targetEndpoint: z.string().min(1).nullable(),
  allowedRuntimeActions: z.array(z.enum(['operator_review_resume_gate'])).default(['operator_review_resume_gate']),
  forbiddenRuntimeActions: z.array(z.string().min(1)).default([]),
  executionPolicy: z.literal('approved_resume_gate_no_runner_execution'),
  evidence: z.array(EvidenceRefSchema).default([]),
  generatedAt: z.number().int(),
})

export const CheckpointResumeAdapterSpikeSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  status: z.enum(['ready', 'blocked']),
  issueCount: z.number().int().min(0),
  blockedReasons: z.array(z.string().min(1)).default([]),
  resumeExecutionGateId: z.string().min(1),
  resumeApprovalId: z.string().min(1).nullable(),
  expectedApprovalVersion: z.number().int().positive().nullable(),
  checkpointId: z.string().min(1).nullable(),
  targetAction: z.literal('checkpoint_resume'),
  schemaDecision: z.object({
    targetTable: z.literal('project_recovery_decisions'),
    requiredAction: z.literal('checkpoint_resume'),
    migrationRequired: z.boolean(),
    reason: z.string().min(1),
  }),
  versionGuard: z.object({
    approvalExpectedVersion: z.number().int().positive().nullable(),
    singleProject: z.boolean(),
    singleCheckpoint: z.boolean(),
    staleVersionBehavior: z.literal('reject'),
  }),
  auditPlan: z.array(z.string().min(1)).min(1),
  rollbackPlan: z.array(z.string().min(1)).min(1),
  forbiddenRuntimeActions: z.array(z.string().min(1)).default([]),
  executionPolicy: z.literal('adapter_spike_only_no_mutation'),
  evidence: z.array(EvidenceRefSchema).default([]),
  generatedAt: z.number().int(),
})

export const CheckpointResumeDecisionSchemaGateSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  status: z.enum(['ready', 'blocked']),
  issueCount: z.number().int().min(0),
  blockedReasons: z.array(z.string().min(1)).default([]),
  adapterSpikeId: z.string().min(1),
  resumeApprovalId: z.string().min(1).nullable(),
  expectedApprovalVersion: z.number().int().positive().nullable(),
  checkpointId: z.string().min(1).nullable(),
  targetTable: z.literal('project_recovery_decisions'),
  targetAction: z.literal('checkpoint_resume'),
  actionSupported: z.boolean(),
  futureWriteContract: z.object({
    requiredFields: z.array(z.enum(['projectId', 'checkpointId', 'action', 'status', 'actorId', 'reason', 'payload', 'createdAt'])).min(1),
    requiredPayloadFields: z.array(z.enum(['resumeApprovalId', 'expectedApprovalVersion', 'checkpointId', 'adapterSpikeId'])).min(1),
    allowedStatuses: z.array(z.enum(['applied', 'noop', 'failed'])).min(1),
    idempotency: z.literal('approval_version_plus_checkpoint'),
  }),
  validationChecks: z.array(z.object({
    id: z.string().min(1),
    status: z.enum(['pass', 'fail']),
    detail: z.string().min(1),
  })),
  executionPolicy: z.literal('schema_gate_only_no_mutation'),
  evidence: z.array(EvidenceRefSchema).default([]),
  generatedAt: z.number().int(),
})

export const CheckpointResumeWritePlanSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  status: z.enum(['ready', 'blocked']),
  issueCount: z.number().int().min(0),
  blockedReasons: z.array(z.string().min(1)).default([]),
  schemaGateId: z.string().min(1),
  resumeApprovalId: z.string().min(1).nullable(),
  expectedApprovalVersion: z.number().int().positive().nullable(),
  checkpointId: z.string().min(1).nullable(),
  targetAction: z.literal('checkpoint_resume'),
  idempotencyKey: z.string().min(1).nullable(),
  decisionPlan: z.object({
    table: z.literal('project_recovery_decisions'),
    action: z.literal('checkpoint_resume'),
    status: z.literal('applied'),
    checkpointId: z.string().min(1).nullable(),
    payload: z.object({
      resumeApprovalId: z.string().min(1).nullable(),
      expectedApprovalVersion: z.number().int().positive().nullable(),
      checkpointId: z.string().min(1).nullable(),
      schemaGateId: z.string().min(1),
    }),
  }),
  approvalExecutionPlan: z.object({
    approvalId: z.string().min(1).nullable(),
    expectedVersion: z.number().int().positive().nullable(),
    nextStatus: z.literal('EXECUTED'),
    executeAfterDecisionWrite: z.boolean(),
  }),
  writeOrder: z.array(z.enum([
    'verify_approval_version',
    'insert_checkpoint_resume_decision',
    'mark_resume_approval_executed',
    'append_audit_evidence',
    'verify_resume_result',
  ])).min(1),
  rollbackPrerequisites: z.array(z.string().min(1)).min(1),
  validationChecks: z.array(z.object({
    id: z.string().min(1),
    status: z.enum(['pass', 'fail']),
    detail: z.string().min(1),
  })),
  forbiddenRuntimeActions: z.array(z.string().min(1)).default([]),
  executionPolicy: z.literal('write_plan_only_no_mutation'),
  evidence: z.array(EvidenceRefSchema).default([]),
  generatedAt: z.number().int(),
})

export const CheckpointResumeExecutionDryRunImpactSchema = z.object({
  id: z.string().min(1),
  domain: z.enum(['recovery_decision', 'approval', 'audit_event', 'checkpoint', 'runner_state']),
  status: z.enum(['simulated', 'blocked', 'unchanged']),
  detail: z.string().min(1),
  expectedWrites: z.number().int().min(0),
})

export const CheckpointResumeExecutionDryRunSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  status: z.enum(['ready', 'blocked']),
  issueCount: z.number().int().min(0),
  blockedReasons: z.array(z.string().min(1)).default([]),
  writePlanId: z.string().min(1),
  idempotencyKey: z.string().min(1).nullable(),
  duplicateDecisionId: z.string().min(1).nullable(),
  resumeApprovalId: z.string().min(1).nullable(),
  expectedApprovalVersion: z.number().int().positive().nullable(),
  checkpointId: z.string().min(1).nullable(),
  validationChecks: z.array(z.object({
    id: z.string().min(1),
    status: z.enum(['pass', 'fail']),
    detail: z.string().min(1),
  })),
  impacts: z.array(CheckpointResumeExecutionDryRunImpactSchema),
  rollbackPrerequisites: z.array(z.string().min(1)).default([]),
  executionPolicy: z.literal('execution_dry_run_only_no_mutation'),
  evidence: z.array(EvidenceRefSchema).default([]),
  generatedAt: z.number().int(),
})

export const CheckpointResumeMutationResultSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  status: z.enum(['executed', 'already_applied']),
  executionDryRunId: z.string().min(1),
  writePlanId: z.string().min(1),
  idempotencyKey: z.string().min(1),
  recoveryDecisionId: z.string().min(1),
  resumeApprovalId: z.string().min(1),
  approvalStatus: z.enum(['APPROVED', 'EXECUTED']),
  approvalVersion: z.number().int().positive(),
  checkpointId: z.string().min(1),
  auditEventId: z.string().min(1).nullable(),
  executedWrites: z.number().int().min(0),
  writeOrder: z.array(z.enum([
    'verify_approval_version',
    'insert_checkpoint_resume_decision',
    'mark_resume_approval_executed',
    'append_audit_evidence',
    'verify_resume_result',
  ])).min(1),
  forbiddenRuntimeActions: z.array(z.string().min(1)).default([]),
  executionPolicy: z.literal('mutation_adapter_no_runtime_resume'),
  evidence: z.array(EvidenceRefSchema).default([]),
  executedAt: z.number().int(),
})

export const CheckpointResumePostMutationVerificationSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  status: z.enum(['ready', 'blocked']),
  issueCount: z.number().int().min(0),
  blockedReasons: z.array(z.string().min(1)).default([]),
  recoveryDecisionId: z.string().min(1).nullable(),
  resumeApprovalId: z.string().min(1).nullable(),
  approvalStatus: z.enum(['REQUESTED', 'APPROVED', 'REJECTED', 'EXECUTED', 'EXPIRED', 'CANCELLED']).nullable(),
  approvalVersion: z.number().int().positive().nullable(),
  checkpointId: z.string().min(1).nullable(),
  auditEventId: z.string().min(1).nullable(),
  outboxId: z.string().min(1).nullable(),
  graphProjectionStatus: z.enum(['ready', 'blocked', 'executed']).nullable(),
  checks: z.array(z.object({
    id: z.enum([
      'checkpoint-resume-decision-present',
      'resume-approval-executed',
      'audit-event-present',
      'outbox-present',
      'graph-projection-executed',
      'runtime-still-gated',
    ]),
    status: z.enum(['pass', 'fail']),
    detail: z.string().min(1),
    evidenceId: z.string().min(1).nullable(),
  })),
  forbiddenRuntimeActions: z.array(z.string().min(1)).default([]),
  executionPolicy: z.literal('post_mutation_verify_only_no_runtime_resume'),
  evidence: z.array(EvidenceRefSchema).default([]),
  generatedAt: z.number().int(),
})

export const CheckpointResumeRestoreReadinessSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  status: z.enum(['ready', 'blocked']),
  issueCount: z.number().int().min(0),
  blockedReasons: z.array(z.string().min(1)).default([]),
  postMutationVerificationId: z.string().min(1),
  postMutationVerificationStatus: z.enum(['ready', 'blocked']),
  recoveryDecisionId: z.string().min(1).nullable(),
  resumeApprovalId: z.string().min(1).nullable(),
  checkpointId: z.string().min(1).nullable(),
  checkpointSnapshotAvailable: z.boolean(),
  checkpointEventOrdinal: z.number().int().nullable(),
  currentEventOrdinal: z.number().int().nullable(),
  cursorDelta: z.number().int().nullable(),
  checkpointProjectVersion: z.number().int().positive().nullable(),
  currentProjectVersion: z.number().int().positive().nullable(),
  activeLeaseTaskIds: z.array(z.string().min(1)).default([]),
  preResumeCheckpointId: z.string().min(1).nullable(),
  checks: z.array(z.object({
    id: z.enum([
      'post-mutation-verification-ready',
      'checkpoint-snapshot-present',
      'event-cursor-not-regressed',
      'project-version-compatible',
      'runner-idle-or-paused',
      'pre-resume-checkpoint-present',
      'runtime-still-gated',
    ]),
    status: z.enum(['pass', 'fail']),
    detail: z.string().min(1),
    evidenceId: z.string().min(1).nullable(),
  })),
  forbiddenRuntimeActions: z.array(z.string().min(1)).default([]),
  executionPolicy: z.literal('restore_readiness_only_no_runtime_resume'),
  evidence: z.array(EvidenceRefSchema).default([]),
  generatedAt: z.number().int(),
})

export const CheckpointResumeRestoreExecutionPlanSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  status: z.enum(['ready', 'blocked']),
  issueCount: z.number().int().min(0),
  blockedReasons: z.array(z.string().min(1)).default([]),
  restoreReadinessId: z.string().min(1),
  restoreReadinessStatus: z.enum(['ready', 'blocked']),
  recoveryDecisionId: z.string().min(1).nullable(),
  resumeApprovalId: z.string().min(1).nullable(),
  checkpointId: z.string().min(1).nullable(),
  idempotencyKey: z.string().min(1).nullable(),
  touchedDomains: z.array(z.object({
    id: z.enum(['checkpoint_snapshot', 'project_event_cursor', 'project_status_version', 'runner_state', 'audit_evidence']),
    mode: z.enum(['read', 'future_write', 'unchanged']),
    detail: z.string().min(1),
    expectedWrites: z.number().int().min(0),
  })),
  writeOrder: z.array(z.enum([
    'verify_restore_readiness',
    'capture_pre_restore_snapshot',
    'apply_checkpoint_snapshot',
    'advance_project_event_cursor',
    'append_restore_audit_event',
    'mark_restore_decision_applied',
    'verify_restored_projection',
  ])).min(1),
  rollbackPrerequisites: z.array(z.string().min(1)).min(1),
  humanConfirmationPoints: z.array(z.string().min(1)).min(1),
  forbiddenRuntimeActions: z.array(z.string().min(1)).default([]),
  executionPolicy: z.literal('restore_execution_plan_only_no_mutation'),
  evidence: z.array(EvidenceRefSchema).default([]),
  generatedAt: z.number().int(),
})

export const CheckpointResumeRestoreMutationDryRunSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  status: z.enum(['ready', 'blocked']),
  issueCount: z.number().int().min(0),
  blockedReasons: z.array(z.string().min(1)).default([]),
  restoreExecutionPlanId: z.string().min(1),
  restoreExecutionPlanStatus: z.enum(['ready', 'blocked']),
  recoveryDecisionId: z.string().min(1).nullable(),
  resumeApprovalId: z.string().min(1).nullable(),
  checkpointId: z.string().min(1).nullable(),
  idempotencyKey: z.string().min(1).nullable(),
  duplicateEventId: z.string().min(1).nullable(),
  cursorDelta: z.number().int().nullable(),
  validationChecks: z.array(z.object({
    id: z.enum([
      'restore-execution-plan-ready',
      'idempotency-key-available',
      'duplicate-idempotency-absent',
      'event-cursor-not-regressed',
      'rollback-coverage-present',
      'runner-state-unchanged',
    ]),
    status: z.enum(['pass', 'fail']),
    detail: z.string().min(1),
    evidenceId: z.string().min(1).nullable(),
  })),
  impacts: z.array(z.object({
    id: z.enum([
      'checkpoint-snapshot-apply',
      'project-event-cursor',
      'project-status-version',
      'audit-evidence',
      'rollback-coverage',
      'runner-state',
    ]),
    domain: z.enum(['checkpoint', 'event_cursor', 'project_state', 'audit_event', 'rollback', 'runner_state']),
    status: z.enum(['simulated', 'blocked', 'unchanged']),
    detail: z.string().min(1),
    expectedWrites: z.number().int().min(0),
  })),
  forbiddenRuntimeActions: z.array(z.string().min(1)).default([]),
  executionPolicy: z.literal('restore_mutation_dry_run_only_no_mutation'),
  evidence: z.array(EvidenceRefSchema).default([]),
  generatedAt: z.number().int(),
})

export const CheckpointResumeRestoreMutationResultSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  status: z.enum(['executed', 'already_applied']),
  restoreMutationDryRunId: z.string().min(1),
  restoreExecutionPlanId: z.string().min(1),
  idempotencyKey: z.string().min(1),
  recoveryDecisionId: z.string().min(1),
  sourceRecoveryDecisionId: z.string().min(1),
  resumeApprovalId: z.string().min(1),
  checkpointId: z.string().min(1),
  auditEventId: z.string().min(1).nullable(),
  executedWrites: z.number().int().min(0),
  writeOrder: z.array(z.enum([
    'verify_restore_mutation_dry_run',
    'insert_checkpoint_restore_intent_decision',
    'append_restore_intent_audit_event',
    'enqueue_restore_intent_evidence',
    'verify_restore_intent_result',
  ])).min(1),
  forbiddenRuntimeActions: z.array(z.string().min(1)).default([]),
  executionPolicy: z.literal('restore_mutation_adapter_intent_only_no_runtime_restore'),
  evidence: z.array(EvidenceRefSchema).default([]),
  executedAt: z.number().int(),
})

export const CheckpointResumeRestorePostMutationVerificationSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  status: z.enum(['ready', 'blocked']),
  issueCount: z.number().int().min(0),
  blockedReasons: z.array(z.string().min(1)).default([]),
  restoreRecoveryDecisionId: z.string().min(1).nullable(),
  sourceRecoveryDecisionId: z.string().min(1).nullable(),
  resumeApprovalId: z.string().min(1).nullable(),
  checkpointId: z.string().min(1).nullable(),
  restoreMutationDryRunId: z.string().min(1).nullable(),
  restoreExecutionPlanId: z.string().min(1).nullable(),
  idempotencyKey: z.string().min(1).nullable(),
  auditEventId: z.string().min(1).nullable(),
  outboxId: z.string().min(1).nullable(),
  graphProjectionStatus: z.enum(['ready', 'blocked', 'executed']).nullable(),
  checks: z.array(z.object({
    id: z.enum([
      'restore-intent-decision-present',
      'source-resume-decision-present',
      'restore-audit-event-present',
      'restore-outbox-present',
      'graph-projection-executed',
      'runtime-still-gated',
    ]),
    status: z.enum(['pass', 'fail']),
    detail: z.string().min(1),
    evidenceId: z.string().min(1).nullable(),
  })),
  forbiddenRuntimeActions: z.array(z.string().min(1)).default([]),
  executionPolicy: z.literal('restore_post_mutation_verify_only_no_runtime_restore'),
  evidence: z.array(EvidenceRefSchema).default([]),
  generatedAt: z.number().int(),
})

export const CheckpointContractSchema = z.object({
  id: z.string().min(1),
  runId: z.string().min(1),
  stateVersion: z.number().int().positive(),
  summary: z.string().min(1),
  artifactIds: z.array(z.string()).default([]),
  resumeCursor: z.string().min(1).nullable(),
  createdAt: z.number().int(),
})

export const HandoffPacketSchema = z.object({
  id: z.string().min(1),
  fromAgentId: z.string().min(1),
  toAgentId: z.string().min(1),
  taskId: z.string().min(1),
  objective: z.string().min(1),
  currentState: z.string().min(1),
  requiredEvidence: z.array(EvidenceRefSchema).default([]),
  stopCondition: z.string().min(1),
})

export const RoadmapFeatureFlagSchema = z.object({
  capability: z.string().min(1),
  uiMock: z.boolean(),
  readProjection: z.boolean(),
  writeActions: z.boolean(),
  automation: z.boolean(),
})

export const ReuseDecisionSchema = z.object({
  dependency: z.string().min(1),
  capabilityLayer: z.string().min(1),
  license: z.string().min(1),
  maintenance: z.enum(['active', 'watch', 'risky', 'unknown']),
  adapterBoundary: z.string().min(1),
  replacementCost: z.enum(['low', 'medium', 'high']),
  spikeRequired: z.boolean(),
  approved: z.boolean(),
})

export const EvalSampleSchema = z.object({
  id: z.string().min(1),
  category: z.enum(['route', 'skill_match', 'autopilot', 'sse_resume', 'context_replay', 'handoff', 'artifact_provenance']),
  input: z.record(z.string(), z.unknown()),
  expected: z.record(z.string(), z.unknown()),
  stopCondition: z.string().min(1),
  risk: RiskLevelSchema,
  source: z.string().min(1),
})

export const PerformanceBudgetSchema = z.object({
  metric: z.string().min(1),
  scope: z.string().min(1),
  initialThreshold: z.number().positive(),
  matureThreshold: z.number().positive(),
  unit: z.string().min(1),
  degradation: z.string().min(1),
})

export const RoadmapFirstSliceScopeSchema = z.object({
  id: z.literal('wp1-project-task-board'),
  route: z.literal('/projects/[id]/tasks'),
  goal: z.string().min(1),
  phases: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      deliverable: z.string().min(1),
      gate: z.string().min(1),
    }),
  ),
  includedCapabilities: z.array(z.string()).min(1),
  excludedCapabilities: z.array(z.string()).min(1),
  rollback: z.string().min(1),
  doneCriteria: z.array(z.string()).min(1),
})

export const RoadmapContractFixtureSchema = z.object({
  project: z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    memoryGraphId: z.string().min(1),
  }),
  tasks: z.array(TaskBoardItemSchema).min(3),
  run: RunProjectionSchema,
  artifact: ArtifactContractSchema,
  approval: ApprovalContractSchema,
  checkpoint: CheckpointContractSchema,
  handoff: HandoffPacketSchema,
})

export const ROADMAP_ENDPOINTS = [
  {
    id: 'project.tasks.list',
    method: 'GET',
    path: '/api/projects/[id]/tasks',
    purpose: 'List project tasks for the board projection.',
    requestSchema: 'none',
    responseSchema: 'TaskBoardItem[]',
    errorSchema: 'ApiErrorEnvelope',
    permission: 'project.tasks.read',
    emitsEvent: null,
    idempotency: 'none',
  },
  {
    id: 'project.tasks.create',
    method: 'POST',
    path: '/api/projects/[id]/tasks',
    purpose: 'Create a project task and append a task.created event.',
    requestSchema: 'ProjectTaskCreateInput',
    responseSchema: 'ProjectTaskContract',
    errorSchema: 'ApiErrorEnvelope',
    permission: 'project.tasks.write',
    emitsEvent: 'task.created',
    idempotency: 'recommended',
  },
  {
    id: 'project.tasks.detail',
    method: 'GET',
    path: '/api/projects/[id]/tasks/[taskId]',
    purpose: 'Return task detail projection with plan, run, review, artifact, and event evidence.',
    requestSchema: 'none',
    responseSchema: 'TaskDetail',
    errorSchema: 'ApiErrorEnvelope',
    permission: 'project.tasks.read',
    emitsEvent: null,
    idempotency: 'none',
  },
  {
    id: 'project.tasks.updateStatus',
    method: 'PATCH',
    path: '/api/projects/[id]/tasks/[taskId]',
    purpose: 'Move a task through the first-slice state machine with optimistic version checks.',
    requestSchema: 'ProjectTaskEventPayload',
    responseSchema: 'TaskDetail',
    errorSchema: 'ApiErrorEnvelope',
    permission: 'project.tasks.write',
    emitsEvent: 'task.updated',
    idempotency: 'required',
  },
  {
    id: 'project.reviewQueue.list',
    method: 'GET',
    path: '/api/projects/[id]/review-queue',
    purpose: 'List tasks waiting for review with evidence and approval blockers.',
    requestSchema: 'none',
    responseSchema: 'ReviewResultContract[]',
    errorSchema: 'ApiErrorEnvelope',
    permission: 'project.reviews.read',
    emitsEvent: null,
    idempotency: 'none',
  },
  {
    id: 'project.reviewQueue.resolve',
    method: 'POST',
    path: '/api/projects/[id]/review-queue/[taskId]/resolve',
    purpose: 'Approve, reject, or request more evidence for a task review.',
    requestSchema: 'ReviewResultContract',
    responseSchema: 'TaskDetail',
    errorSchema: 'ApiErrorEnvelope',
    permission: 'project.reviews.write',
    emitsEvent: 'task.review_resolved',
    idempotency: 'required',
  },
  {
    id: 'project.agentGaps.list',
    method: 'GET',
    path: '/api/projects/[id]/agent-gaps',
    purpose: 'List capability gaps where Nuwa may propose a bounded agent draft.',
    requestSchema: 'none',
    responseSchema: 'AgentDraftRecord[]',
    errorSchema: 'ApiErrorEnvelope',
    permission: 'project.capabilities.read',
    emitsEvent: null,
    idempotency: 'none',
  },
  {
    id: 'project.agentGaps.propose',
    method: 'POST',
    path: '/api/projects/[id]/agent-gaps/proposals',
    purpose: 'Create a Nuwa agent draft from a queue gap without enabling runtime execution.',
    requestSchema: 'AgentDraftRecord',
    responseSchema: 'AgentDraftRecord',
    errorSchema: 'ApiErrorEnvelope',
    permission: 'project.capabilities.write',
    emitsEvent: null,
    idempotency: 'required',
  },
  {
    id: 'project.toolWorkshop.list',
    method: 'GET',
    path: '/api/projects/[id]/tool-workshop/manifests',
    purpose: 'List Luban tool manifests with permissions, risk, owner, and health check.',
    requestSchema: 'none',
    responseSchema: 'ToolManifestContract[]',
    errorSchema: 'ApiErrorEnvelope',
    permission: 'project.tools.read',
    emitsEvent: null,
    idempotency: 'none',
  },
  {
    id: 'project.toolWorkshop.validate',
    method: 'POST',
    path: '/api/projects/[id]/tool-workshop/manifests/[manifestId]/validate',
    purpose: 'Validate a tool manifest through the policy and health-check gate before use.',
    requestSchema: 'ToolManifestContract',
    responseSchema: 'PolicyDecision',
    errorSchema: 'ApiErrorEnvelope',
    permission: 'project.tools.validate',
    emitsEvent: null,
    idempotency: 'required',
  },
  {
    id: 'project.memoryGraph.list',
    method: 'GET',
    path: '/api/projects/[id]/memory-graph',
    purpose: 'Return project-isolated memory graph nodes with explicit global inheritance markers.',
    requestSchema: 'none',
    responseSchema: 'ProjectMemoryNode[]',
    errorSchema: 'ApiErrorEnvelope',
    permission: 'project.memory.read',
    emitsEvent: null,
    idempotency: 'none',
  },
  {
    id: 'project.routeTrace.detail',
    method: 'GET',
    path: '/api/projects/[id]/route-trace/[traceId]',
    purpose: 'Show why a task matched a skill, subagent, automation, tool, or skip decision.',
    requestSchema: 'none',
    responseSchema: 'CapabilityCard',
    errorSchema: 'ApiErrorEnvelope',
    permission: 'project.capabilities.read',
    emitsEvent: null,
    idempotency: 'none',
  },
  {
    id: 'project.graphRuns.detail',
    method: 'GET',
    path: '/api/projects/[id]/graph-runs/[runId]',
    purpose: 'Return planner, executor, router, human gate, status, and checkpoint projection for a graph run.',
    requestSchema: 'none',
    responseSchema: 'GraphRunContract',
    errorSchema: 'ApiErrorEnvelope',
    permission: 'project.graphRuns.read',
    emitsEvent: null,
    idempotency: 'none',
  },
  {
    id: 'project.graphRuns.create',
    method: 'POST',
    path: '/api/projects/[id]/graph-runs',
    purpose: 'Create a gated graph-run draft without enabling autonomous execution.',
    requestSchema: 'GraphRunContract',
    responseSchema: 'GraphRunContract',
    errorSchema: 'ApiErrorEnvelope',
    permission: 'project.graphRuns.write',
    emitsEvent: null,
    idempotency: 'required',
  },
  {
    id: 'project.sse.resume',
    method: 'GET',
    path: '/api/projects/[id]/stream?after=<eventId>',
    purpose: 'Resume a project event stream from the last acknowledged event id.',
    requestSchema: 'SseResumeCursor',
    responseSchema: 'StreamEvent',
    errorSchema: 'ApiErrorEnvelope',
    permission: 'project.stream.read',
    emitsEvent: null,
    idempotency: 'none',
  },
] satisfies z.infer<typeof EndpointContractSchema>[]

export const ROADMAP_TASK_ENDPOINTS = ROADMAP_ENDPOINTS.filter((endpoint) => endpoint.id.startsWith('project.tasks.'))

export const ROADMAP_TASK_REDUCERS = [
  {
    eventType: 'task.created',
    target: 'project_tasks',
    idempotencyKeyRequired: true,
    staleVersionBehavior: 'reject',
  },
  {
    eventType: 'task.review_requested',
    target: 'task_board_projection',
    idempotencyKeyRequired: true,
    staleVersionBehavior: 'reject',
  },
  {
    eventType: 'task.review_resolved',
    target: 'task_detail_projection',
    idempotencyKeyRequired: true,
    staleVersionBehavior: 'reject',
  },
] satisfies z.infer<typeof ReducerContractSchema>[]

export const ROADMAP_FIRST_SLICE_SCOPE = {
  id: 'wp1-project-task-board',
  route: '/projects/[id]/tasks',
  goal: 'Deliver one inspectable task-card workflow before enabling Nuwa, Luban, graph orchestration, or desktop automation.',
  phases: [
    {
      id: 'mock-ui',
      name: 'Mock UI',
      deliverable: 'Kanban board, detail drawer, loading, empty, error, and permission states backed by contract fixtures.',
      gate: 'Playwright can open the page and inspect the task states.',
    },
    {
      id: 'read-projection',
      name: 'Read projection',
      deliverable: 'TaskBoardItem[] and TaskDetail projections assembled from existing project task data.',
      gate: 'Projection tests pass and no database migration is required.',
    },
    {
      id: 'controlled-action',
      name: 'Controlled action',
      deliverable: 'Version-checked task status transition with event evidence and policy decision.',
      gate: 'Happy path, validation error, version conflict, and policy denied tests pass.',
    },
  ],
  includedCapabilities: [
    'task board',
    'task detail drawer',
    'run status projection',
    'review entry point',
    'artifact/evidence references',
    'HTML roadmap status updates',
  ],
  excludedCapabilities: [
    'Nuwa agent creation runtime',
    'Luban tool generation runtime',
    'React Flow graph orchestration runtime',
    'Autopilot code patching runtime',
    'remote runner fleet',
    'desktop automation beyond controlled planning',
  ],
  rollback: 'Disable the project task board feature flag back to mock/read-only mode and keep append-only evidence intact.',
  doneCriteria: [
    'The route can be opened and inspected.',
    'At least three task cards cover ready, running, and review/blocked states.',
    'Task detail fields map to documented schemas.',
    'No deferred P3-P14 capability is enabled by this slice.',
  ],
} satisfies z.infer<typeof RoadmapFirstSliceScopeSchema>

export const ROADMAP_FIRST_SLICE_FIXTURE = {
  project: {
    id: 'prj_roadmap_wp1',
    name: 'AgentHub WP1 Task Board Slice',
    memoryGraphId: 'pmg_prj_roadmap_wp1',
  },
  tasks: [
    {
      id: 'ptsk_ready_contract',
      projectId: 'prj_roadmap_wp1',
      title: 'Freeze task board contracts',
      description: 'Validate TaskBoardItem and TaskDetail before wiring runtime APIs.',
      status: 'READY',
      kind: 'contract',
      assigneeAgentId: null,
      role: 'architect',
      acceptanceCriteria: ['Endpoint map and schema fixtures parse successfully.'],
      expectedArtifacts: ['roadmap-domain-contracts.ts'],
      leaseOwner: null,
      leaseExpiresAt: null,
      version: 1,
      createdAt: 1_000,
      updatedAt: 1_100,
      completedAt: null,
      column: 'ready',
      priority: 'high',
      blocker: null,
      runProjection: null,
      reviewState: 'none',
      evidence: [],
      nextAction: 'Assign or claim the task for execution.',
    },
    {
      id: 'ptsk_running_projection',
      projectId: 'prj_roadmap_wp1',
      title: 'Build read projection',
      description: 'Map ProjectTaskRow into board cards without a database migration.',
      status: 'RUNNING',
      kind: 'implementation',
      assigneeAgentId: 'agent_dev_1',
      role: 'developer',
      acceptanceCriteria: ['Projection service maps status, criteria, artifacts, and next action.'],
      expectedArtifacts: ['roadmap-domain-projections.ts'],
      leaseOwner: 'runner-local-1',
      leaseExpiresAt: 2_000,
      version: 2,
      createdAt: 1_200,
      updatedAt: 1_500,
      completedAt: null,
      column: 'running',
      priority: 'normal',
      blocker: null,
      runProjection: {
        runId: 'run_wp1_projection',
        status: 'running',
        agentId: 'agent_dev_1',
        startedAt: 1_500,
        endedAt: null,
        error: null,
      },
      reviewState: 'none',
      evidence: [{ kind: 'run', id: 'run_wp1_projection', label: 'Projection run' }],
      nextAction: 'Watch the run and collect execution evidence.',
    },
    {
      id: 'ptsk_review_gate',
      projectId: 'prj_roadmap_wp1',
      title: 'Review contract evidence',
      description: 'Confirm the first slice does not enable deferred autonomous capabilities.',
      status: 'REVIEW_REQUIRED',
      kind: 'review',
      assigneeAgentId: 'agent_reviewer_1',
      role: 'reviewer',
      acceptanceCriteria: ['Review evidence references tests and roadmap status updates.'],
      expectedArtifacts: ['roadmap-domain-projections.test.ts', 'agenthub-optimization-roadmap.html'],
      leaseOwner: null,
      leaseExpiresAt: null,
      version: 1,
      createdAt: 1_600,
      updatedAt: 1_900,
      completedAt: null,
      column: 'review',
      priority: 'high',
      blocker: null,
      runProjection: null,
      reviewState: 'requested',
      evidence: [{ kind: 'artifact', id: 'artifact_wp1_contract_report', label: 'Contract test report' }],
      nextAction: 'Review the produced evidence and approve, reject, or request more evidence.',
    },
  ],
  run: {
    runId: 'run_wp1_projection',
    status: 'running',
    agentId: 'agent_dev_1',
    startedAt: 1_500,
    endedAt: null,
    error: null,
  },
  artifact: {
    id: 'artifact_wp1_contract_report',
    projectId: 'prj_roadmap_wp1',
    taskId: 'ptsk_review_gate',
    title: 'WP1 contract validation report',
    kind: 'test_report',
    provenance: [{ kind: 'run', id: 'run_wp1_projection', label: 'Projection run' }],
    validationState: 'valid',
    createdAt: 2_000,
  },
  approval: {
    id: 'approval_wp1_status_change',
    projectId: 'prj_roadmap_wp1',
    taskId: 'ptsk_review_gate',
    action: 'project.tasks.updateStatus',
    risk: 'medium',
    status: 'requested',
    requestedBy: 'agent_reviewer_1',
    decidedBy: null,
    evidence: [{ kind: 'artifact', id: 'artifact_wp1_contract_report' }],
    createdAt: 2_100,
  },
  checkpoint: {
    id: 'checkpoint_wp1_contracts',
    runId: 'run_wp1_projection',
    stateVersion: 1,
    summary: 'WP1 can start from contract fixtures before runtime API wiring.',
    artifactIds: ['artifact_wp1_contract_report'],
    resumeCursor: 'event_0021',
    createdAt: 2_200,
  },
  handoff: {
    id: 'handoff_wp1_ui',
    fromAgentId: 'architect_1',
    toAgentId: 'frontend_1',
    taskId: 'ptsk_ready_contract',
    objective: 'Build the mock task board UI from the first-slice fixture.',
    currentState: 'Contract fixtures are ready for UI consumption.',
    requiredEvidence: [{ kind: 'checkpoint', id: 'checkpoint_wp1_contracts' }],
    stopCondition: 'The page opens with three task cards and no deferred capability controls enabled.',
  },
} satisfies z.infer<typeof RoadmapContractFixtureSchema>

export type RoadmapTaskStatus = z.infer<typeof RoadmapTaskStatusSchema>
export type TaskBoardColumn = z.infer<typeof TaskBoardColumnSchema>
export type ProjectTaskContract = z.infer<typeof ProjectTaskContractSchema>
export type RunProjection = z.infer<typeof RunProjectionSchema>
export type TaskBoardItem = z.infer<typeof TaskBoardItemSchema>
export type TaskDetail = z.infer<typeof TaskDetailSchema>
export type ReviewQueueItem = z.infer<typeof ReviewQueueItemSchema>
export type EndpointContract = z.infer<typeof EndpointContractSchema>
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>
export type ApiErrorEnvelope = z.infer<typeof ApiErrorEnvelopeSchema>
export type EvidenceRef = z.infer<typeof EvidenceRefSchema>
export type PolicyDecision = z.infer<typeof PolicyDecisionSchema>
export type ProjectMemoryNode = z.infer<typeof ProjectMemoryNodeSchema>
export type CapabilityCard = z.infer<typeof CapabilityCardSchema>
export type AgentDraftRecord = z.infer<typeof AgentDraftRecordSchema>
export type ToolManifestContract = z.infer<typeof ToolManifestContractSchema>
export type RunnerSchedulerCandidate = z.infer<typeof RunnerSchedulerCandidateSchema>
export type RunnerSchedulerQueueItem = z.infer<typeof RunnerSchedulerQueueItemSchema>
export type RunnerSchedulerSnapshot = z.infer<typeof RunnerSchedulerSnapshotSchema>
export type AutopilotTriageIssue = z.infer<typeof AutopilotTriageIssueSchema>
export type AutopilotTriageSnapshot = z.infer<typeof AutopilotTriageSnapshotSchema>
export type AutopilotActionCandidate = z.infer<typeof AutopilotActionCandidateSchema>
export type AutopilotActionGateSnapshot = z.infer<typeof AutopilotActionGateSnapshotSchema>
export type AutopilotApprovalGateItem = z.infer<typeof AutopilotApprovalGateItemSchema>
export type AutopilotApprovalGateSnapshot = z.infer<typeof AutopilotApprovalGateSnapshotSchema>
export type AutopilotRecoveryExecutionCandidate = z.infer<typeof AutopilotRecoveryExecutionCandidateSchema>
export type AutopilotRecoveryExecutionSnapshot = z.infer<typeof AutopilotRecoveryExecutionSnapshotSchema>
export type AutopilotRecoveryExecutionResult = z.infer<typeof AutopilotRecoveryExecutionResultSchema>
export type GraphRunNode = z.infer<typeof GraphRunNodeSchema>
export type GraphRunEdge = z.infer<typeof GraphRunEdgeSchema>
export type GraphRunProjection = z.infer<typeof GraphRunProjectionSchema>
export type GraphRuntimeGateSnapshot = z.infer<typeof GraphRuntimeGateSnapshotSchema>
export type GraphDraftRecord = z.infer<typeof GraphDraftRecordSchema>
export type GraphDraftReviewRecord = z.infer<typeof GraphDraftReviewRecordSchema>
export type RuntimePlanCompileResult = z.infer<typeof RuntimePlanCompileResultSchema>
export type CheckpointReplayPreviewResult = z.infer<typeof CheckpointReplayPreviewResultSchema>
export type CheckpointReplayApprovalRecord = z.infer<typeof CheckpointReplayApprovalRecordSchema>
export type CheckpointReplayExecutionCandidate = z.infer<typeof CheckpointReplayExecutionCandidateSchema>
export type CheckpointReplayDryRun = z.infer<typeof CheckpointReplayDryRunSchema>
export type CheckpointReplayResumeApprovalRecord = z.infer<typeof CheckpointReplayResumeApprovalRecordSchema>
export type CheckpointReplayResumeExecutionGate = z.infer<typeof CheckpointReplayResumeExecutionGateSchema>
export type CheckpointResumeAdapterSpike = z.infer<typeof CheckpointResumeAdapterSpikeSchema>
export type CheckpointResumeDecisionSchemaGate = z.infer<typeof CheckpointResumeDecisionSchemaGateSchema>
export type CheckpointResumeWritePlan = z.infer<typeof CheckpointResumeWritePlanSchema>
export type CheckpointResumeExecutionDryRun = z.infer<typeof CheckpointResumeExecutionDryRunSchema>
export type CheckpointResumeMutationResult = z.infer<typeof CheckpointResumeMutationResultSchema>
export type CheckpointResumePostMutationVerification = z.infer<typeof CheckpointResumePostMutationVerificationSchema>
export type CheckpointResumeRestoreReadiness = z.infer<typeof CheckpointResumeRestoreReadinessSchema>
export type CheckpointResumeRestoreExecutionPlan = z.infer<typeof CheckpointResumeRestoreExecutionPlanSchema>
export type CheckpointResumeRestoreMutationDryRun = z.infer<typeof CheckpointResumeRestoreMutationDryRunSchema>
export type CheckpointResumeRestoreMutationResult = z.infer<typeof CheckpointResumeRestoreMutationResultSchema>
export type CheckpointResumeRestorePostMutationVerification = z.infer<typeof CheckpointResumeRestorePostMutationVerificationSchema>
export type RoadmapFirstSliceScope = z.infer<typeof RoadmapFirstSliceScopeSchema>
export type RoadmapContractFixture = z.infer<typeof RoadmapContractFixtureSchema>
