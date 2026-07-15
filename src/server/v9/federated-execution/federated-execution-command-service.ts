import { and, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectApprovalRow, ProjectTaskRow } from '@/db/schema'
import { enqueueNativeDispatchTask } from '@/server/agent-runner'
import { createConversation } from '@/server/conversation-service'
import { newId, newMessageId } from '@/server/ids'
import { appendTaskEventInTransaction } from '@/server/task-event-service'
import { abortRun as abortActiveRun } from '@/server/conversation-service'
import type { DispatchPlanItem } from '@/shared/types'

export interface FederatedExecutionInvocationInput {
  projectId: string
  taskId: string
  approvalId: string
  callerOrganizationId: string
  providerOrganizationId: string
  approvedCapabilityId: string
  approvedCapabilityVersion: string
  policyDecision: string
  inputClassification: string
  credentialBoundary: string
  evidenceRequirements: string[]
  executionTimeWindow?: {
    startsAt: number
    endsAt: number
  }
  requestSummary?: string
  actorId: string
  resolvedBy: string
  agentScriptHint?: string | null
}

export interface FederatedExecutionInvocationRecord {
  executionId: string
  dispatchTaskRowId: string
  parentRunId: string
  conversationId: string
  projectId: string
  taskId: string
  approvalId: string
  approvalStatus: ProjectApprovalRow['status']
  taskStatus: ProjectTaskRow['status']
  createdAt: number
}

export class FederatedExecutionInvocationError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'PROJECT_NOT_FOUND'
      | 'TASK_NOT_FOUND'
      | 'TASK_NOT_IN_PROJECT'
      | 'APPROVAL_NOT_FOUND'
      | 'APPROVAL_NOT_APPROVED'
      | 'APPROVAL_TASK_MISMATCH'
      | 'CALLER_ORG_MISMATCH'
      | 'PROVIDER_ORG_MISMATCH'
      | 'CAPABILITY_MISMATCH'
      | 'POLICY_MISMATCH'
      | 'WINDOW_EXPIRED'
      | 'REVOKED_OR_SUSPENDED'
      | 'MISSING_ASSIGNEE'
      | 'EXECUTION_NOT_FOUND'
      | 'EXECUTION_NOT_CANCELABLE',
  ) {
    super(message)
    this.name = 'FederatedExecutionInvocationError'
  }
}

export async function createFederatedExecutionInvocation(
  input: FederatedExecutionInvocationInput,
): Promise<FederatedExecutionInvocationRecord> {
  const now = Date.now()
  const project = await db.query.projects.findFirst({ where: eq(schema.projects.id, input.projectId) })
  if (!project) {
    throw new FederatedExecutionInvocationError(`Project not found: ${input.projectId}`, 'PROJECT_NOT_FOUND')
  }
  const task = await db.query.projectTasks.findFirst({ where: eq(schema.projectTasks.id, input.taskId) })
  if (!task) {
    throw new FederatedExecutionInvocationError(`Task not found: ${input.taskId}`, 'TASK_NOT_FOUND')
  }
  if (task.projectId !== project.id) {
    throw new FederatedExecutionInvocationError('Task does not belong to the target project', 'TASK_NOT_IN_PROJECT')
  }
  const approval = await db.query.projectApprovals.findFirst({ where: eq(schema.projectApprovals.id, input.approvalId) })
  if (!approval) {
    throw new FederatedExecutionInvocationError(`Approval not found: ${input.approvalId}`, 'APPROVAL_NOT_FOUND')
  }
  if (approval.projectId !== project.id || approval.taskId !== task.id) {
    throw new FederatedExecutionInvocationError('Approval does not match the requested task', 'APPROVAL_TASK_MISMATCH')
  }

  assertExecutionGuardrails(project.ownerId, task, approval, input)

  if (approval.status !== 'APPROVED') {
    throw new FederatedExecutionInvocationError('Approval has not been approved', 'APPROVAL_NOT_APPROVED')
  }
  if (!task.assigneeAgentId) {
    throw new FederatedExecutionInvocationError('Task has no assigned agent', 'MISSING_ASSIGNEE')
  }

  const conversation = await ensureExecutionConversation({
    projectId: project.id,
    task,
  })

  const parentRunId = newId('run')
  const triggerMessageId = newMessageId()
  const dispatchTaskRowId = newId('dtask')
  const executionTitle = input.requestSummary?.trim() || task.title
  const prompt = buildInvocationPrompt({
    title: executionTitle,
    summary: input.requestSummary?.trim() || task.description?.trim() || task.title,
    approvedCapabilityId: input.approvedCapabilityId,
    approvedCapabilityVersion: input.approvedCapabilityVersion,
    policyDecision: input.policyDecision,
    inputClassification: input.inputClassification,
    credentialBoundary: input.credentialBoundary,
    evidenceRequirements: input.evidenceRequirements,
    agentScriptHint: input.agentScriptHint,
  })

  await db.transaction((tx) => {
    const projectUpdate = tx
      .update(schema.projects)
      .set({
        primaryConversationId: conversation.conversationId,
        updatedAt: now,
        version: project.version + 1,
      })
      .where(eq(schema.projects.id, project.id))
      .run()
    if (projectUpdate.changes !== 1) {
      throw new FederatedExecutionInvocationError('Failed to update project conversation binding', 'PROJECT_NOT_FOUND')
    }

    if (conversation.shouldUpdateAgentRoster || conversation.shouldAttachProjectId) {
      tx
        .update(schema.conversations)
        .set({
          agentIds: conversation.agentIds,
          mode: conversation.agentIds.length >= 2 ? 'group' : 'single',
          projectId: project.id,
          updatedAt: now,
        })
        .where(eq(schema.conversations.id, conversation.conversationId))
        .run()
    }

    tx.insert(schema.messages).values({
      id: triggerMessageId,
      conversationId: conversation.conversationId,
      role: 'user',
      agentId: null,
      parts: [{ type: 'text', content: prompt }],
      status: 'complete',
      parentMessageId: null,
      mentionedAgentIds: [],
      runId: null,
      createdAt: now,
    }).run()

    tx.insert(schema.agentRuns).values({
      id: parentRunId,
      conversationId: conversation.conversationId,
      agentId: task.assigneeAgentId!,
      triggerMessageId,
      status: 'created',
      parentRunId: approval.id,
      startedAt: now,
    }).run()

    const planItem: DispatchPlanItem = {
      id: task.id,
      agentId: task.assigneeAgentId!,
      task: prompt,
      acceptanceCriteria: parseStringArray(task.acceptanceCriteria),
      requiredEvidence: input.evidenceRequirements,
    }

    tx.insert(schema.dispatchTasks).values({
      id: dispatchTaskRowId,
      conversationId: conversation.conversationId,
      parentRunId,
      childRunId: null,
      taskId: task.id,
      agentId: task.assigneeAgentId!,
      planItem,
      currentState: 'queued',
      stateVersion: 0,
      lastEventSequence: 0,
      createdAt: now,
      updatedAt: now,
    }).run()

    appendTaskEventInTransaction(tx, {
      dispatchTaskRowId,
      type: 'task_created',
      payload: { task: planItem },
      actorType: 'orchestrator',
      actorId: input.actorId,
      causationId: approval.id,
      idempotencyKey: `${approval.id}:federated-task-created`,
    })

    tx
      .update(schema.projectApprovals)
      .set({
        status: 'EXECUTED',
        resolvedBy: input.resolvedBy,
        decisionReason: approval.decisionReason,
        version: approval.version + 1,
        resolvedAt: now,
      })
      .where(and(eq(schema.projectApprovals.id, approval.id), eq(schema.projectApprovals.status, 'APPROVED')))
      .run()
  })

  enqueueNativeDispatchTask(dispatchTaskRowId)

  return {
    executionId: `dispatch:${dispatchTaskRowId}`,
    dispatchTaskRowId,
    parentRunId,
    conversationId: conversation.conversationId,
    projectId: project.id,
    taskId: task.id,
    approvalId: approval.id,
    approvalStatus: 'EXECUTED',
    taskStatus: task.status,
    createdAt: now,
  }
}

export async function cancelFederatedExecutionInvocation(args: {
  executionId: string
  reason?: string | null
  actorId: string
}): Promise<FederatedExecutionInvocationRecord> {
  const dispatchTaskRowId = parseDispatchExecutionId(args.executionId)
  if (!dispatchTaskRowId) {
    throw new FederatedExecutionInvocationError('Execution id is not a dispatch record', 'EXECUTION_NOT_FOUND')
  }

  const dispatch = await db.query.dispatchTasks.findFirst({ where: eq(schema.dispatchTasks.id, dispatchTaskRowId) })
  if (!dispatch) {
    throw new FederatedExecutionInvocationError(`Execution not found: ${args.executionId}`, 'EXECUTION_NOT_FOUND')
  }
  if (['completed', 'failed', 'cancelled'].includes(dispatch.currentState)) {
    throw new FederatedExecutionInvocationError('Execution is not cancelable', 'EXECUTION_NOT_CANCELABLE')
  }

  if (dispatch.childRunId) {
    await abortActiveRun(dispatch.childRunId).catch(() => undefined)
  }

  const task = await db.query.projectTasks.findFirst({ where: eq(schema.projectTasks.id, dispatch.taskId) })
  const project = await db.query.projects.findFirst({ where: eq(schema.projects.id, task?.projectId ?? '') })
  const approval = task
    ? await db.query.projectApprovals.findFirst({
        where: and(eq(schema.projectApprovals.projectId, task.projectId), eq(schema.projectApprovals.taskId, task.id)),
      })
    : null

  await db.transaction((tx) => {
    appendTaskEventInTransaction(tx, {
      dispatchTaskRowId,
      toState: 'cancelled',
      type: 'task_failed',
      payload: { reason: args.reason?.trim() || 'Execution cancelled' },
      actorType: 'user',
      actorId: args.actorId,
      causationId: dispatch.childRunId ?? undefined,
      idempotencyKey: `${dispatch.id}:cancelled`,
    })
  })

  return {
    executionId: `dispatch:${dispatchTaskRowId}`,
    dispatchTaskRowId,
    parentRunId: dispatch.parentRunId,
    conversationId: dispatch.conversationId,
    projectId: project?.id ?? 'unknown',
    taskId: dispatch.taskId,
    approvalId: approval?.id ?? dispatch.parentRunId,
    approvalStatus: approval?.status ?? 'REQUESTED',
    taskStatus: task?.status ?? 'CANCELLED',
    createdAt: dispatch.createdAt,
  }
}

async function ensureExecutionConversation(input: {
  projectId: string
  task: ProjectTaskRow
}): Promise<{ conversationId: string; agentIds: string[]; shouldUpdateAgentRoster: boolean; shouldAttachProjectId: boolean }> {
  const project = await db.query.projects.findFirst({ where: eq(schema.projects.id, input.projectId) })
  if (!project) throw new FederatedExecutionInvocationError(`Project not found: ${input.projectId}`, 'PROJECT_NOT_FOUND')

  const existingConversationId = project.primaryConversationId
  if (!existingConversationId) {
    const conversation = await createConversation({
      title: `${project.name} · federated execution`,
      mode: 'single',
      agentIds: [input.task.assigneeAgentId!],
    })
    return {
      conversationId: conversation.id,
      agentIds: [input.task.assigneeAgentId!],
      shouldUpdateAgentRoster: false,
      shouldAttachProjectId: true,
    }
  }

  const conversation = await db.query.conversations.findFirst({
    where: eq(schema.conversations.id, existingConversationId),
  })
  if (!conversation) {
    throw new FederatedExecutionInvocationError(`Conversation not found: ${existingConversationId}`, 'PROJECT_NOT_FOUND')
  }
  const nextAgentIds = Array.from(new Set([...conversation.agentIds, input.task.assigneeAgentId!]))
  return {
    conversationId: conversation.id,
    agentIds: nextAgentIds,
    shouldUpdateAgentRoster: nextAgentIds.length !== conversation.agentIds.length,
    shouldAttachProjectId: false,
  }
}

function assertExecutionGuardrails(
  callerOrganizationId: string,
  task: ProjectTaskRow,
  approval: ProjectApprovalRow,
  input: FederatedExecutionInvocationInput,
): void {
  if (callerOrganizationId !== input.callerOrganizationId) {
    throw new FederatedExecutionInvocationError('Caller organization mismatch', 'CALLER_ORG_MISMATCH')
  }

  const request = approval.request as Record<string, unknown>
  const requestedProviderOrg = readStringField(request, ['providerOrganizationId', 'providerOrganization', 'organizationId'])
  const requestedCapabilityId = readStringField(request, ['approvedCapabilityId', 'capabilityId'])
  const requestedCapabilityVersion = readStringField(request, ['approvedCapabilityVersion', 'capabilityVersion'])
  const requestedPolicyDecision = readStringField(request, ['policyDecision', 'approvalDecision'])
  const requestedInputClassification = readStringField(request, ['inputClassification'])
  const requestedCredentialBoundary = readStringField(request, ['credentialBoundary'])
  const requestedEvidenceRequirements = readStringArrayField(request, ['evidenceRequirements'])
  const requestedPartnerStatus = readStringField(request, ['partnerStatus', 'providerStatus'])
  const requestedCapabilityStatus = readStringField(request, ['capabilityStatus'])
  const requestedRevocationStatus = readStringField(request, ['revocationStatus'])
  const window = readWindow(request)

  if (requestedProviderOrg && requestedProviderOrg !== input.providerOrganizationId) {
    throw new FederatedExecutionInvocationError('Provider organization mismatch', 'PROVIDER_ORG_MISMATCH')
  }
  if (requestedCapabilityId && requestedCapabilityId !== input.approvedCapabilityId) {
    throw new FederatedExecutionInvocationError('Capability id mismatch', 'CAPABILITY_MISMATCH')
  }
  if (requestedCapabilityVersion && requestedCapabilityVersion !== input.approvedCapabilityVersion) {
    throw new FederatedExecutionInvocationError('Capability version mismatch', 'CAPABILITY_MISMATCH')
  }
  if (requestedPolicyDecision && requestedPolicyDecision !== input.policyDecision) {
    throw new FederatedExecutionInvocationError('Policy decision mismatch', 'POLICY_MISMATCH')
  }
  if (requestedInputClassification && requestedInputClassification !== input.inputClassification) {
    throw new FederatedExecutionInvocationError('Input classification mismatch', 'POLICY_MISMATCH')
  }
  if (requestedCredentialBoundary && requestedCredentialBoundary !== input.credentialBoundary) {
    throw new FederatedExecutionInvocationError('Credential boundary mismatch', 'POLICY_MISMATCH')
  }
  if (requestedEvidenceRequirements.length > 0) {
    const next = [...new Set(input.evidenceRequirements)]
    if (requestedEvidenceRequirements.join('|') !== next.join('|')) {
      throw new FederatedExecutionInvocationError('Evidence requirements mismatch', 'POLICY_MISMATCH')
    }
  }
  if (requestedPartnerStatus && ['suspended', 'revoked', 'exited'].includes(requestedPartnerStatus.toLowerCase())) {
    throw new FederatedExecutionInvocationError('Partner is suspended or revoked', 'REVOKED_OR_SUSPENDED')
  }
  if (requestedCapabilityStatus && ['suspended', 'deprecated', 'revoked'].includes(requestedCapabilityStatus.toLowerCase())) {
    throw new FederatedExecutionInvocationError('Capability is suspended or revoked', 'REVOKED_OR_SUSPENDED')
  }
  if (requestedRevocationStatus && requestedRevocationStatus.toLowerCase() !== 'active') {
    throw new FederatedExecutionInvocationError('Partner or capability is revoked', 'REVOKED_OR_SUSPENDED')
  }
  if (window && window.endsAt <= Date.now()) {
    throw new FederatedExecutionInvocationError('Execution window has expired', 'WINDOW_EXPIRED')
  }
}

function buildInvocationPrompt(input: {
  title: string
  summary: string
  approvedCapabilityId: string
  approvedCapabilityVersion: string
  policyDecision: string
  inputClassification: string
  credentialBoundary: string
  evidenceRequirements: string[]
  agentScriptHint?: string | null
}): string {
  const sections = [
    input.title,
    `Summary: ${input.summary}`,
    `Capability: ${input.approvedCapabilityId}@${input.approvedCapabilityVersion}`,
    `Policy: ${input.policyDecision}`,
    `Input classification: ${input.inputClassification}`,
    `Credential boundary: ${input.credentialBoundary}`,
    `Evidence requirements: ${input.evidenceRequirements.join(', ')}`,
  ]
  if (input.agentScriptHint?.trim()) sections.push(input.agentScriptHint.trim())
  return sections.join('\n')
}

function parseStringArray(value: string): string[] {
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

function readStringField(record: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return null
}

function readStringArrayField(record: Record<string, unknown>, keys: string[]): string[] {
  for (const key of keys) {
    const value = record[key]
    if (Array.isArray(value)) {
      return value
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim())
    }
  }
  return []
}

function readWindow(record: Record<string, unknown>): { startsAt: number; endsAt: number } | null {
  const value = record.executionTimeWindow
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const startsAt = (value as Record<string, unknown>).startsAt
  const endsAt = (value as Record<string, unknown>).endsAt
  if (typeof startsAt !== 'number' || typeof endsAt !== 'number') return null
  return { startsAt, endsAt }
}

function parseDispatchExecutionId(executionId: string): string | null {
  const trimmed = executionId.trim()
  if (!trimmed.startsWith('dispatch:')) return null
  return trimmed.slice('dispatch:'.length)
}
