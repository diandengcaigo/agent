import path from 'node:path'
import { existsSync } from 'node:fs'

import type { AgentHandoffRequest, AgentHandoffToolInput, BlockerType } from '@/shared/types'

import { buildRequestKey } from './handoff-risk'
import { newId } from './ids'
import {
  normalizeActionIds,
  normalizeCapabilityIds,
  normalizePermissionIds,
  normalizeRequestedToolIds,
} from './capability-registry'
import type {
  AgentTargetResolution,
  ChildTaskContext,
  HandoffTargetOutcome,
  MaterializedHandoff,
} from './agent-runner-types'
import type { RiskClassifierOptions } from './handoff-risk'

export type BlockerResolution =
  | { action: 'transition'; state: 'waiting_dependency' | 'waiting_input' | 'waiting_approval' }
  | { action: 'replan' }
  | { action: 'redispatch' }
  | { action: 'fail'; reason: string }

export function resolveHandoffTargetOutcome(
  resolution: AgentTargetResolution,
  context: ChildTaskContext,
): HandoffTargetOutcome {
  void context
  switch (resolution.status) {
    case 'resolved':
      return { action: 'continue' }
    case 'missing':
      return { action: 'continue', forcePending: true }
    case 'ambiguous':
      return { action: 'continue', forcePending: true, forceHighRisk: true }
    case 'unknown':
      return { action: 'reject', reason: `Unknown target Agent: ${resolution.mention}` }
    case 'orchestrator':
      return { action: 'replan', reason: 'Handoff target is Orchestrator' }
  }
}

export function resolveBlockedReport(blockerType: BlockerType): BlockerResolution {
  switch (blockerType) {
    case 'dependency':
    case 'external_condition':
      return { action: 'transition', state: 'waiting_dependency' }
    case 'user_input':
      return { action: 'transition', state: 'waiting_input' }
    case 'approval':
      return { action: 'transition', state: 'waiting_approval' }
    case 'missing_capability':
      return { action: 'replan' }
    case 'missing_tool':
      return { action: 'redispatch' }
    case 'unrecoverable':
      return { action: 'fail', reason: 'Task reported unrecoverable blocker' }
  }
}

export function materializeHandoffRequest(
  input: AgentHandoffToolInput,
  context: ChildTaskContext,
): MaterializedHandoff {
  const capabilities = normalizeCapabilityIds(input.requiredCapabilities)
  const tools = normalizeRequestedToolIds(input.requestedTools)
  const permissions = normalizePermissionIds(input.requestedPermissions)
  const actions = normalizeActionIds(input.requestedActions)
  const targetResolution = resolveAgentTarget(
    input.suggestedToAgentId,
    input.suggestedToAgentMention,
    context.agents,
  )
  const request = {
    ...input,
    suggestedToAgentId: targetResolution.status === 'resolved' ? targetResolution.agentId : null,
    id: newId('hr'),
    sourceTaskId: context.taskId,
    parentRunId: context.parentRunId,
    fromAgentId: context.agentId,
    requiredCapabilities: capabilities.known,
    requestedTools: tools.known,
    requestedPermissions: permissions.known,
    requestedActions: actions.known,
    lineage: [...context.lineage, context.taskId],
    handoffDepth: context.handoffDepth + 1,
    requestKey: '',
  }

  return {
    request: { ...request, requestKey: buildRequestKey(request) },
    targetResolution,
    registryUnknowns: {
      capabilities: capabilities.unknown,
      tools: tools.unknown,
      permissions: permissions.unknown,
      actions: actions.unknown,
    },
  }
}

export function buildHandoffRiskContext(
  request: AgentHandoffRequest,
  childContext: ChildTaskContext,
  registryUnknowns: MaterializedHandoff['registryUnknowns'],
): RiskClassifierOptions {
  const unknownRegistryValues = Object.values(registryUnknowns).flat()
  return {
    autoDispatchEnabled: childContext.autoDispatchEnabled,
    allowedAutoDispatchKinds: childContext.allowedAutoDispatchKinds,
    hasFileConflict: false,
    hasCrossWorkspaceTarget: false,
    hasCrossConversationTarget: false,
    hasFailedEvidence: request.evidence.some((item) => item.passed === false),
    hasUpstreamBlockers: childContext.currentBlockers.length > 0,
    hasMissingTargetPaths: request.relevantFiles.length === 0 && request.changedFiles.length === 0,
    hasMajorPhaseBoundary: false,
    modifiesExistingFiles: request.changedFiles.some((file) => existsSync(path.join(childContext.workspaceId, file))),
    missingCapabilities: missingTargetCapabilities(request, childContext),
    unknownRegistryValues,
    duplicateRequest: false,
    maxHandoffDepth: childContext.maxHandoffDepth,
  }
}

function resolveAgentTarget(
  suggestedToAgentId: string | null | undefined,
  suggestedToAgentMention: string | undefined,
  agents: ChildTaskContext['agents'],
): AgentTargetResolution {
  if (suggestedToAgentId) {
    const byId = agents.find((agent) => agent.id === suggestedToAgentId)
    if (!byId) return { status: 'unknown', mention: suggestedToAgentId }
    return byId.isOrchestrator ? { status: 'orchestrator' } : { status: 'resolved', agentId: byId.id }
  }

  const mention = suggestedToAgentMention?.trim()
  if (!mention) return { status: 'missing' }

  const normalizedCandidates = normalizeAgentMentionCandidates(mention)
  const idMatches = agents.filter((agent) => normalizedCandidates.includes(agent.id.trim().toLowerCase()))
  if (idMatches.length === 1) {
    return idMatches[0].isOrchestrator ? { status: 'orchestrator' } : { status: 'resolved', agentId: idMatches[0].id }
  }
  if (idMatches.length > 1) return { status: 'ambiguous', candidateIds: idMatches.map((agent) => agent.id) }

  const matches = agents.filter((agent) => normalizedCandidates.includes(agent.name.trim().toLowerCase()))
  if (matches.length === 0) return { status: 'unknown', mention }
  if (matches.length > 1) return { status: 'ambiguous', candidateIds: matches.map((agent) => agent.id) }
  return matches[0].isOrchestrator ? { status: 'orchestrator' } : { status: 'resolved', agentId: matches[0].id }
}

function normalizeAgentMentionCandidates(mention: string): string[] {
  const trimmed = mention.trim()
  const withoutAt = trimmed.replace(/^@/, '').trim()
  const parenValues = Array.from(withoutAt.matchAll(/\(([^)]+)\)/g), (match) => match[1]?.trim()).filter(
    (value): value is string => Boolean(value),
  )
  const withoutParens = withoutAt.replace(/\([^)]*\)/g, '').trim()
  return Array.from(new Set([withoutAt, withoutParens, ...parenValues].map((value) => value.toLowerCase()).filter(Boolean)))
}

function missingTargetCapabilities(request: AgentHandoffToolInput, context: ChildTaskContext): string[] {
  if (!request.suggestedToAgentId) return request.requiredCapabilities
  const target = context.agents.find((agent) => agent.id === request.suggestedToAgentId)
  if (!target) return request.requiredCapabilities
  return request.requiredCapabilities.filter((capability) => !target.capabilities.includes(capability))
}
