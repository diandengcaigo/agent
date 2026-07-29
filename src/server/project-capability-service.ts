import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectApprovalRow } from '@/db/schema'
import { buildHeuristicAgentConfigDraft } from '@/server/agent-draft-service'
import { appendProjectEvent } from '@/server/paac-event-service'
import { createProjectApproval } from '@/server/paac-approval-service'
import { routeToolInvocation } from '@/server/tool-router'
import { toolRegistry } from '@/server/tools/registry'
import { getAgentToolPreset } from '@/shared/agent-builder-config'
import {
  AgentDraftRecordSchema,
  AgentDraftReviewRecordSchema,
  CapabilityCardSchema,
  type AgentDraftRecord,
  type AgentDraftReviewRecord,
  type CapabilityCard,
} from '@/shared/roadmap-domain-contracts'

const GAP_TASK_STATUSES = new Set(['READY', 'RUNNING'] as const)
const AGENT_GAP_REVIEW_KIND = 'agent_gap_review'
const AGENT_GAP_REVIEW_REQUESTED_EVENT = 'agent_gap.review_requested'

export class ProjectCapabilityServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'PROJECT_NOT_FOUND'
      | 'AGENT_GAP_NOT_FOUND'
      | 'AGENT_GAP_BLOCKED'
      | 'AGENT_GAP_REVIEW_NOT_REQUESTABLE'
      | 'AGENT_GAP_INVALID_INPUT',
  ) {
    super(message)
    this.name = 'ProjectCapabilityServiceError'
  }
}

export interface ProjectCapabilityIndex {
  cards: CapabilityCard[]
  sourceSummary: {
    toolCount: number
    invocationCount: number
    draftCount: number
    gapCount: number
  }
}

export interface RequestProjectAgentGapReviewInput {
  projectId: string
  requestedBy: string
  proposal: AgentDraftRecord
  reason?: string | null
}

export async function getProjectCapabilityIndex(projectId: string): Promise<ProjectCapabilityIndex> {
  const [project, invocations, gaps] = await Promise.all([
    db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) }),
    db.query.toolInvocations.findMany({
      where: eq(schema.toolInvocations.projectId, projectId),
      orderBy: [desc(schema.toolInvocations.startedAt)],
      limit: 50,
    }),
    listProjectAgentGaps(projectId),
  ])

  const draft = buildHeuristicAgentConfigDraft({
    intent: project?.goal ?? 'Create a bounded project helper agent.',
    followUp: 'Generate a draft only. Do not auto-create or execute the agent.',
  })

  const cards = [
    CapabilityCardSchema.parse({
      id: `agent-draft:${projectId}`,
      name: `Nuwa draft suggestion: ${draft.name}`,
      capabilityType: 'subagent',
      description: draft.description,
      stableInputs: ['project goal', 'user intent', 'tool preset'],
      clearOutputs: ['agent draft', 'role boundary', 'tool permissions'],
      recurrenceEvidence: [],
      confidence: 'medium',
      validation: 'Draft must be reviewed by a user before saving or queue assignment.',
    }),
    ...toolRegistry.list().map((tool) => toToolCapabilityCard(tool.name)),
    ...invocations.slice(0, 8).map((invocation) =>
      CapabilityCardSchema.parse({
        id: `tool-invocation:${invocation.id}`,
        name: `Tool receipt: ${invocation.toolName}`,
        capabilityType: 'tool',
        description: `${invocation.status} invocation with ${invocation.riskLevel} risk.`,
        stableInputs: ['tool name', 'input hash', 'project id'],
        clearOutputs: ['receipt', 'status', 'output hash', 'error'],
        recurrenceEvidence: [{ kind: 'tool_invocation', id: invocation.id }],
        confidence: invocation.status === 'complete' ? 'high' : invocation.status === 'running' ? 'medium' : 'low',
        validation: 'Receipt is read-only evidence from tool-gateway/tool-invocation-service.',
      }),
    ),
  ]

  return {
    cards,
    sourceSummary: {
      toolCount: toolRegistry.list().length,
      invocationCount: invocations.length,
      draftCount: 1,
      gapCount: gaps.length,
    },
  }
}

export async function listProjectAgentGaps(projectId: string): Promise<AgentDraftRecord[]> {
  const [project, tasks, agents] = await Promise.all([
    db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) }),
    db.query.projectTasks.findMany({
      where: eq(schema.projectTasks.projectId, projectId),
      orderBy: [desc(schema.projectTasks.updatedAt)],
      limit: 20,
    }),
    db.query.agents.findMany({
      orderBy: [desc(schema.agents.isBuiltin), desc(schema.agents.createdAt)],
    }),
  ])

  if (!project) {
    throw new ProjectCapabilityServiceError(`Project not found: ${projectId}`, 'PROJECT_NOT_FOUND')
  }

  const existingReviews = await listProjectAgentGapReviewRecords(projectId)
  const reviewByGapId = new Map(existingReviews.map((review) => [review.agentGapId, review] as const))

  const gaps: AgentDraftRecord[] = []
  const seen = new Set<string>()
  for (const task of tasks) {
    if (!GAP_TASK_STATUSES.has(task.status as 'READY' | 'RUNNING')) continue
    if (task.assigneeAgentId) continue

    const draft = buildHeuristicAgentConfigDraft({
      intent: [project.goal, task.title, task.description ?? ''].filter(Boolean).join(' · '),
      followUp: `Project role=${task.role}. Generate a bounded queue-gap draft only. Do not auto-create or execute the agent.`,
    })
    const draftCapabilities = normalizeDraftCapabilitiesForRole(task.role, draft.capabilities)
    const requiredTools = normalizeDraftToolsForRole(task.role, draft.toolNames)
    const roleCapability = roleToPrimaryCapability(task.role)
    const requestedCapability =
      draftCapabilities.find((capability) => capability === roleCapability) ?? roleCapability
    const gapId = `agent-gap:${task.id}`
    if (seen.has(gapId)) continue
    seen.add(gapId)

    const hasCoverage = agents.some((agent) =>
      agentCanCoverGap(agent.capabilities, [roleCapability, ...draftCapabilities], requestedCapability),
    )
    if (hasCoverage) continue

    const fit = scoreProjectAgentGap({
      requestedCapability,
      role: task.role,
      draftCapabilities,
      requiredTools,
      taskTitle: task.title,
      taskDescription: task.description ?? '',
      projectGoal: project.goal,
    })

    gaps.push(
      AgentDraftRecordSchema.parse({
        id: gapId,
        source: 'queue_gap',
        requestedCapability,
        proposedAgentName: draft.name,
        roleBoundary: buildRoleBoundary(project.name, task.role, task.title),
        requiredTools,
        requiredMemoryScopes: ['project'],
        fitScore: fit.score,
        fitBand: fit.band,
        fitReasons: fit.reasons,
        approvalState: toGapApprovalState(reviewByGapId.get(gapId) ?? null),
        reviewApprovalId: reviewByGapId.get(gapId)?.approvalId ?? null,
        reviewApprovalStatus: reviewByGapId.get(gapId)?.approvalStatus ?? null,
        createdAt: task.updatedAt,
      }),
    )
  }

  if (gaps.length === 0 && agents.length === 0) {
    const draft = buildHeuristicAgentConfigDraft({
      intent: project.goal,
      followUp: 'No suitable agent exists yet. Generate a bounded project helper draft only.',
    })
    gaps.push(
      AgentDraftRecordSchema.parse({
        id: `agent-gap:${project.id}:project-goal`,
        source: 'queue_gap',
        requestedCapability: draft.capabilities[0] ?? '任务执行',
        proposedAgentName: draft.name,
        roleBoundary: `Focus on project-scoped work for "${project.name}". Stay within the project context and do not auto-execute queued tasks.`,
        requiredTools: normalizeDraftToolsForRole('developer', draft.toolNames),
        requiredMemoryScopes: ['project'],
        fitScore: 78,
        fitBand: 'review',
        fitReasons: ['No existing agents are registered, so a bounded helper draft is reasonable but still needs human review.'],
        approvalState: 'needs_user_approval',
        reviewApprovalId: null,
        reviewApprovalStatus: null,
        createdAt: project.updatedAt,
      }),
    )
  }

  return gaps
}

export async function proposeProjectAgentGapDraft(
  projectId: string,
  input: AgentDraftRecord,
): Promise<AgentDraftRecord> {
  const gaps = await listProjectAgentGaps(projectId)
  const matched =
    gaps.find((gap) => gap.id === input.id) ??
    gaps.find(
      (gap) =>
        gap.requestedCapability === input.requestedCapability &&
        gap.proposedAgentName === input.proposedAgentName,
    )
  if (!matched) {
    throw new ProjectCapabilityServiceError(
      `Agent gap proposal not found for project ${projectId}`,
      'AGENT_GAP_NOT_FOUND',
    )
  }
  if (matched.fitBand === 'blocked') {
    throw new ProjectCapabilityServiceError(
      `Agent gap proposal is blocked for project ${projectId}`,
      'AGENT_GAP_BLOCKED',
    )
  }

  return AgentDraftRecordSchema.parse({
    ...matched,
    approvalState: 'draft',
    createdAt: Date.now(),
  })
}

export async function requestProjectAgentGapReview(
  input: RequestProjectAgentGapReviewInput,
): Promise<{ review: AgentDraftReviewRecord; created: boolean }> {
  const projectId = input.projectId.trim()
  const requestedBy = input.requestedBy.trim()
  if (!projectId || !requestedBy) {
    throw new ProjectCapabilityServiceError('projectId and requestedBy are required', 'AGENT_GAP_INVALID_INPUT')
  }

  const matched = await proposeProjectAgentGapDraft(projectId, input.proposal)
  if (matched.approvalState !== 'draft') {
    throw new ProjectCapabilityServiceError('Only a reviewed draft proposal can request human review', 'AGENT_GAP_REVIEW_NOT_REQUESTABLE')
  }

  const existing = (await listProjectAgentGapReviewRecords(projectId)).find((review) => review.agentGapId === matched.id) ?? null
  if (existing) {
    return { review: existing, created: false }
  }

  const reason = input.reason?.trim() || null
  const approval = await createProjectApproval({
    projectId,
    taskId: toProjectTaskId(matched.id),
    riskLevel: matched.fitBand === 'ready' ? 'medium' : 'high',
    request: {
      kind: AGENT_GAP_REVIEW_KIND,
      agentGapId: matched.id,
      requestedCapability: matched.requestedCapability,
      proposedAgentName: matched.proposedAgentName,
      roleBoundary: matched.roleBoundary,
      requiredTools: matched.requiredTools,
      requiredMemoryScopes: matched.requiredMemoryScopes,
      fitScore: matched.fitScore,
      fitBand: matched.fitBand,
      fitReasons: matched.fitReasons,
      requestedBy,
      reason,
    },
  })

  await appendProjectEvent({
    projectId,
    taskId: toProjectTaskId(matched.id),
    type: AGENT_GAP_REVIEW_REQUESTED_EVENT,
    actorType: 'user',
    actorId: requestedBy,
    idempotencyKey: `${AGENT_GAP_REVIEW_REQUESTED_EVENT}:${matched.id}`,
    payload: {
      type: AGENT_GAP_REVIEW_REQUESTED_EVENT,
      approvalId: approval.id,
      agentGapId: matched.id,
      requestedCapability: matched.requestedCapability,
      proposedAgentName: matched.proposedAgentName,
      requestedBy,
      reason,
    },
  })

  return {
    review: AgentDraftReviewRecordSchema.parse({
      id: `agdr_${approval.id}`,
      projectId,
      agentGapId: matched.id,
      approvalId: approval.id,
      approvalStatus: approval.status,
      approvalVersion: approval.version,
      requestedBy,
      reason,
      proposedAgentName: matched.proposedAgentName,
      requestedAt: approval.createdAt,
    }),
    created: true,
  }
}

export async function listProjectAgentGapReviewRecords(projectId: string): Promise<AgentDraftReviewRecord[]> {
  const approvals = await db.query.projectApprovals.findMany({
    where: eq(schema.projectApprovals.projectId, projectId),
    orderBy: [desc(schema.projectApprovals.createdAt)],
  })

  return approvals
    .map((approval) => approvalToAgentGapReviewRecord(projectId, approval))
    .filter((record): record is AgentDraftReviewRecord => record !== null)
}

function toToolCapabilityCard(toolName: string): CapabilityCard {
  const routed = routeToolInvocation(toolName)
  const policy = routed?.policy
  return CapabilityCardSchema.parse({
    id: `tool:${toolName}`,
    name: toolName,
    capabilityType: 'tool',
    description: routed?.tool.description ?? `Registered tool ${toolName}`,
    stableInputs: ['tool args schema', 'tool context', 'policy classification'],
    clearOutputs: ['ToolResult', 'tool invocation receipt'],
    recurrenceEvidence: [],
    confidence: policy?.approvalRequired ? 'medium' : 'high',
    validation: policy
      ? `${policy.sideEffectClass}; risk=${policy.riskLevel}; approvalRequired=${policy.approvalRequired}`
      : 'Tool must pass registry resolution before use.',
  })
}

function agentCanCoverGap(
  capabilities: string[] | null,
  requestedCapabilities: string[],
  primaryCapability: string,
): boolean {
  const normalized = new Set((capabilities ?? []).map((value) => value.trim().toLowerCase()).filter(Boolean))
  if (normalized.size === 0) return false
  if (normalized.has(primaryCapability.trim().toLowerCase())) return true
  return requestedCapabilities.some((capability) => normalized.has(capability.trim().toLowerCase()))
}

function roleToPrimaryCapability(role: string): string {
  switch (role) {
    case 'architect':
      return '图示'
    case 'reviewer':
      return '审查验证'
    case 'qa':
      return '本地验证'
    case 'pm':
      return '需求澄清'
    default:
      return '代码实现'
  }
}

function buildRoleBoundary(projectName: string, role: string, taskTitle: string): string {
  return `Focus on ${role} work for "${taskTitle}" in project "${projectName}". Stay project-scoped, explain missing capability coverage, and never auto-create or auto-assign the agent.`
}

function approvalToAgentGapReviewRecord(
  projectId: string,
  approval: ProjectApprovalRow,
): AgentDraftReviewRecord | null {
  const request = approval.request as Record<string, unknown>
  if (request.kind !== AGENT_GAP_REVIEW_KIND) return null
  if (typeof request.agentGapId !== 'string' || typeof request.proposedAgentName !== 'string' || typeof request.requestedBy !== 'string') {
    return null
  }

  return AgentDraftReviewRecordSchema.parse({
    id: `agdr_${approval.id}`,
    projectId,
    agentGapId: request.agentGapId,
    approvalId: approval.id,
    approvalStatus: approval.status,
    approvalVersion: approval.version,
    requestedBy: request.requestedBy,
    reason: typeof request.reason === 'string' ? request.reason : null,
    proposedAgentName: request.proposedAgentName,
    requestedAt: approval.createdAt,
  })
}

function toGapApprovalState(review: AgentDraftReviewRecord | null): AgentDraftRecord['approvalState'] {
  if (!review) return 'needs_user_approval'
  if (review.approvalStatus === 'APPROVED' || review.approvalStatus === 'EXECUTED') return 'approved'
  if (review.approvalStatus === 'REJECTED' || review.approvalStatus === 'EXPIRED' || review.approvalStatus === 'CANCELLED') return 'rejected'
  return 'needs_user_approval'
}

function toProjectTaskId(gapId: string): string | null {
  const [, rawTaskId] = gapId.split('agent-gap:')
  if (!rawTaskId || rawTaskId.includes(':project-goal')) return null
  return rawTaskId
}

function normalizeDraftToolsForRole(role: string, tools: string[]): string[] {
  if (role === 'developer') {
    return [...getAgentToolPreset('local-code').tools]
  }
  if (role === 'reviewer' || role === 'qa') {
    return [...getAgentToolPreset('review').tools]
  }
  if (role === 'architect') {
    return [...getAgentToolPreset('artifact').tools]
  }

  return Array.from(new Set(tools))
}

function normalizeDraftCapabilitiesForRole(role: string, capabilities: string[]): string[] {
  const normalized = new Set(capabilities)
  switch (role) {
    case 'architect':
      normalized.add('图示')
      break
    case 'reviewer':
      normalized.add('审查验证')
      normalized.add('风险发现')
      normalized.add('改进建议')
      break
    case 'qa':
      normalized.add('本地验证')
      normalized.add('命令行')
      break
    case 'pm':
      normalized.add('需求澄清')
      normalized.add('任务执行')
      break
    default:
      normalized.add('代码实现')
      normalized.add('本地验证')
      normalized.add('命令行')
      break
  }
  return [...normalized]
}

function scoreProjectAgentGap(input: {
  requestedCapability: string
  role: string
  draftCapabilities: string[]
  requiredTools: string[]
  taskTitle: string
  taskDescription: string
  projectGoal: string
}): { score: number; band: 'blocked' | 'review' | 'ready'; reasons: string[] } {
  let score = 50
  const reasons: string[] = []
  const combined = `${input.projectGoal} ${input.taskTitle} ${input.taskDescription}`.toLowerCase()

  if (input.draftCapabilities.includes(input.requestedCapability)) {
    score += 20
    reasons.push(`Draft capabilities include the requested capability "${input.requestedCapability}".`)
  } else {
    score -= 15
    reasons.push(`Draft capabilities do not explicitly include "${input.requestedCapability}".`)
  }

  if (input.requiredTools.length > 0 && input.requiredTools.length <= 8) {
    score += 10
    reasons.push(`Required tools stay bounded at ${input.requiredTools.length}.`)
  } else if (input.requiredTools.length > 8) {
    score -= 10
    reasons.push(`Required tools expand to ${input.requiredTools.length}, which weakens draft focus.`)
  }

  if (input.role === 'developer' && /(api|route|server|implement|build|代码|实现)/.test(combined)) {
    score += 15
    reasons.push('Task language matches an implementation-oriented developer draft.')
  }
  if (input.role === 'reviewer' && /(review|审查|evidence|risk|验证)/.test(combined)) {
    score += 15
    reasons.push('Task language matches a review-oriented reviewer draft.')
  }
  if (input.role === 'qa' && /(test|验证|smoke|回归)/.test(combined)) {
    score += 15
    reasons.push('Task language matches a QA-focused validation draft.')
  }
  if (input.role === 'architect' && /(diagram|架构|flow|mermaid|design)/.test(combined)) {
    score += 15
    reasons.push('Task language matches an architecture-focused draft.')
  }
  if (input.role === 'pm' && /(plan|需求|scope|目标|协调)/.test(combined)) {
    score += 15
    reasons.push('Task language matches a planning-oriented PM draft.')
  }

  if (input.taskDescription.trim().length < 8) {
    score -= 15
    reasons.push('Task description is too thin, so the draft still lacks enough queue evidence.')
  }

  if (
    input.requestedCapability === '代码实现' &&
    !/(api|route|server|implement|build|代码|实现|修复|debug|命令|cli|test|验证)/.test(combined)
  ) {
    score -= 20
    reasons.push('Implementation intent is still too vague for a code-focused queue-gap draft.')
  }

  if (input.requestedCapability === '代码实现' && !input.requiredTools.some((tool) => ['fs_read', 'fs_write', 'bash'].includes(tool))) {
    score -= 20
    reasons.push('Implementation draft is missing local code tools, so it is blocked.')
  }

  const boundedScore = Math.max(0, Math.min(100, score))
  if (boundedScore < 60) {
    return { score: boundedScore, band: 'blocked', reasons }
  }
  if (boundedScore < 80) {
    return { score: boundedScore, band: 'review', reasons }
  }
  return { score: boundedScore, band: 'ready', reasons }
}
