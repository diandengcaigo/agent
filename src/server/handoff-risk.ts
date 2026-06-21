import { createHash } from 'node:crypto'

import type { AgentHandoffRequest, HandoffDecision, PendingHandoff, RiskReason } from '@/shared/types'

export interface RiskClassifierOptions {
  autoDispatchEnabled: boolean
  allowedAutoDispatchKinds: Array<'read_only' | 'artifact_only'>
  hasFileConflict?: boolean
  hasCrossWorkspaceTarget?: boolean
  hasCrossConversationTarget?: boolean
  hasAmbiguousTarget?: boolean
  hasFailedEvidence?: boolean
  hasUpstreamBlockers?: boolean
  hasMissingTargetPaths?: boolean
  hasMajorPhaseBoundary?: boolean
  modifiesExistingFiles?: boolean
  missingCapabilities?: string[]
  unknownRegistryValues?: string[]
  duplicateRequest?: boolean
  maxHandoffDepth?: number
}

function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}

function stableHash(parts: unknown[]): string {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 24)
}

export function buildRequestKey(request: AgentHandoffRequest): string {
  return `handoff:${stableHash([
    request.parentRunId,
    request.sourceTaskId,
    request.pending.map(normalizeText),
    request.suggestedToAgentId,
    request.relevantFiles.map(normalizeText).sort(),
  ])}`
}

export function buildDispatchKey(
  request: AgentHandoffRequest,
  draft: Pick<PendingHandoff['editableDraft'], 'resolvedToAgentId' | 'pending' | 'acceptanceCriteria'>,
): string {
  return `handoff:${stableHash([
    request.parentRunId,
    request.sourceTaskId,
    draft.pending.map(normalizeText),
    draft.resolvedToAgentId,
    draft.acceptanceCriteria.map(normalizeText),
    request.relevantFiles.map(normalizeText).sort(),
  ])}`
}

const HARD_HIGH_RISK_VALUES = new Set([
  'delete_file',
  'move_file',
  'dependency_install',
  'database_migration',
  'deploy',
  'external_publish',
  'security_policy_change',
  'cross_workspace',
  'cross_conversation',
  'deploy_artifact',
  'deploy_workspace',
])

const MEDIUM_RISK_TOOLS = new Set(['fs_write', 'bash'])
const MEDIUM_RISK_PERMISSIONS = new Set(['workspace_write'])

function hasHardHighRisk(request: AgentHandoffRequest, options: RiskClassifierOptions): boolean {
  return (
    request.requestedPermissions.some((permission) => HARD_HIGH_RISK_VALUES.has(permission)) ||
    request.requestedTools.some((tool) => HARD_HIGH_RISK_VALUES.has(tool)) ||
    request.requestedActions.some((action) => HARD_HIGH_RISK_VALUES.has(action)) ||
    Boolean(options.hasCrossWorkspaceTarget || options.hasCrossConversationTarget)
  )
}

export function classifyHandoffRisk(
  request: AgentHandoffRequest,
  options: RiskClassifierOptions,
): HandoffDecision {
  const reasons: RiskReason[] = []
  let score = 0

  for (const permission of request.requestedPermissions) {
    if (HARD_HIGH_RISK_VALUES.has(permission)) {
      reasons.push({ code: `permission.${permission}`, message: `Requested permission: ${permission}`, weight: 5 })
      score += 5
    } else if (MEDIUM_RISK_PERMISSIONS.has(permission)) {
      reasons.push({ code: `permission.${permission}`, message: `Requested write permission: ${permission}`, weight: 2 })
      score += 2
    }
  }

  for (const tool of request.requestedTools) {
    if (HARD_HIGH_RISK_VALUES.has(tool)) {
      reasons.push({ code: `tool.${tool}`, message: `Requested high-risk tool: ${tool}`, weight: 5 })
      score += 5
    } else if (MEDIUM_RISK_TOOLS.has(tool)) {
      reasons.push({ code: `tool.${tool}`, message: `Requested write-capable tool: ${tool}`, weight: 2 })
      score += 2
    }
  }

  for (const action of request.requestedActions) {
    if (HARD_HIGH_RISK_VALUES.has(action)) {
      reasons.push({ code: `action.${action}`, message: `Requested high-risk action: ${action}`, weight: 5 })
      score += 5
    }
  }

  if (options.hasFileConflict) {
    reasons.push({ code: 'file_conflict', message: 'Parallel task may touch the same file', weight: 4 })
    score += 4
  }
  if (options.hasCrossWorkspaceTarget) {
    reasons.push({ code: 'cross_workspace', message: 'Handoff target crosses workspace boundary', weight: 5 })
    score += 5
  }
  if (options.hasCrossConversationTarget) {
    reasons.push({ code: 'cross_conversation', message: 'Handoff target crosses conversation boundary', weight: 5 })
    score += 5
  }
  if (options.hasFailedEvidence) {
    reasons.push({ code: 'failed_evidence', message: 'Upstream evidence includes a failed check', weight: 4 })
    score += 4
  }
  if (options.hasUpstreamBlockers) {
    reasons.push({ code: 'upstream_blockers', message: 'Source task reported unresolved blockers', weight: 3 })
    score += 3
  }
  if (options.hasMissingTargetPaths) {
    reasons.push({ code: 'target_paths_missing', message: 'Target paths were not declared for the handoff', weight: 3 })
    score += 3
  }
  if (options.hasMajorPhaseBoundary) {
    reasons.push({ code: 'major_phase_boundary', message: 'Handoff crosses a major implementation phase', weight: 2 })
    score += 2
  }
  if (options.modifiesExistingFiles) {
    reasons.push({ code: 'existing_file_modification', message: 'Handoff continues work on existing files', weight: 2 })
    score += 2
  }
  if (options.duplicateRequest) {
    reasons.push({ code: 'duplicate_handoff', message: 'Same handoff request was already seen', weight: 4 })
    score += 4
  }
  if ((options.missingCapabilities ?? []).length > 0) {
    reasons.push({
      code: 'missing_capability',
      message: `Missing capabilities: ${options.missingCapabilities!.join(', ')}`,
      weight: 3,
    })
    score += 3
  }
  for (const value of options.unknownRegistryValues ?? []) {
    reasons.push({ code: 'unknown_registry_value', message: `Unknown registry value: ${value}`, weight: 3 })
    score += 3
  }
  if (options.hasAmbiguousTarget || !request.suggestedToAgentId) {
    reasons.push({ code: 'target_not_resolved', message: 'Handoff target is missing or ambiguous', weight: 5 })
    score += 5
  }
  if (request.handoffDepth >= (options.maxHandoffDepth ?? 3)) {
    reasons.push({ code: 'handoff_depth', message: 'Handoff depth limit reached', weight: 5 })
    score += 5
  }

  const systemRiskLevel = hasHardHighRisk(request, options) || score >= 5 ? 'high' : score >= 2 ? 'medium' : 'low'
  const isReadOnlyAllowed = options.allowedAutoDispatchKinds.includes('read_only')
  const isArtifactOnlyAllowed =
    options.allowedAutoDispatchKinds.includes('artifact_only') &&
    request.requestedTools.every((tool) => tool === 'read_artifact' || tool === 'write_artifact')
  const canAutoDispatch =
    options.autoDispatchEnabled &&
    systemRiskLevel === 'low' &&
    Boolean(request.suggestedToAgentId) &&
    !options.hasAmbiguousTarget &&
    !options.hasCrossWorkspaceTarget &&
    !options.hasCrossConversationTarget &&
    request.requestedPermissions.every((permission) => permission === 'workspace_read') &&
    ((isReadOnlyAllowed &&
      request.requestedTools.every((tool) => tool === 'fs_read' || tool === 'fs_list' || tool === 'read_artifact')) ||
      isArtifactOnlyAllowed)

  return {
    requestId: request.id,
    resolvedToAgentId: canAutoDispatch ? request.suggestedToAgentId ?? null : null,
    decision: canAutoDispatch ? 'auto_approved' : 'pending_approval',
    systemRiskLevel,
    systemRiskReasons: reasons,
  }
}
