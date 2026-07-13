import type { ArtifactRow, ConversationRow, ProjectApprovalRow, ProjectCheckpointRow, ProjectRow, ProjectTaskRow } from '@/db/schema'

export type WorkspaceRole = 'viewer' | 'member' | 'admin' | 'owner'

export interface WorkspaceFeatureFlags {
  enabled: boolean
  approvals: boolean
  artifacts: boolean
  recovery: boolean
  timeline: boolean
}

export interface WorkspaceProjectContext {
  project: ProjectRow
  conversation: ConversationRow | null
  conversationTitle: string | null
  conversationAgentIds: string[]
  agentNames: string[]
}

export interface WorkspaceTaskSummary {
  task: ProjectTaskRow
  assigneeName: string | null
  dependencyTaskIds: string[]
  dependencyTitles: string[]
  blockedBy: string[]
  acceptanceCriteriaCount: number
  expectedArtifactsCount: number
}

export interface WorkspaceApprovalSummary {
  approval: ProjectApprovalRow
  taskTitle: string | null
  requestSummary: string
}

export interface WorkspaceArtifactSummary {
  artifact: ArtifactRow
  previewHref: string
  reviewHref: string
}

export interface WorkspaceRecoveryCheckpointSummary {
  checkpoint: ProjectCheckpointRow
}

export interface WorkspaceRecoveryDecisionSummary {
  decision: {
    id: string
    action: string
    status: string
    actorId: string
    reason: string | null
    createdAt: number
    payloadSummary: string
  }
}

export interface WorkspaceTimelineEntry {
  id: string
  kind: 'project_event' | 'audit_event' | 'checkpoint' | 'decision'
  title: string
  detail: string
  at: number
  sourceHref: string
  tone: 'neutral' | 'positive' | 'warning' | 'danger'
}

export interface WorkspaceViewModel {
  organizationId: string
  role: WorkspaceRole
  featureFlags: WorkspaceFeatureFlags
  projectOptions: Array<{ id: string; name: string; status: string; version: number }>
  selectedProjectId: string | null
  projectContext: WorkspaceProjectContext | null
  summary: {
    projectCount: number
    taskCount: number
    approvalCount: number
    artifactCount: number
    checkpointCount: number
    decisionCount: number
  }
  tasks: WorkspaceTaskSummary[]
  approvals: WorkspaceApprovalSummary[]
  artifacts: WorkspaceArtifactSummary[]
  recovery: {
    generatedAt: number
    taskCounts: Record<string, number>
    approvalCounts: Record<string, number>
    outboxCounts: Record<string, number>
    expiredLeaseTaskIds: string[]
    failedTaskIds: string[]
    pendingApprovalIds: string[]
    latestEventOrdinal: number | null
    checkpoints: WorkspaceRecoveryCheckpointSummary[]
    decisions: WorkspaceRecoveryDecisionSummary[]
  }
  timeline: WorkspaceTimelineEntry[]
  permissions: {
    canReview: boolean
    canRecover: boolean
    canInspectArtifacts: boolean
  }
}

export interface WorkspaceModelInput {
  organizationId: string
  role: WorkspaceRole
  featureFlags: WorkspaceFeatureFlags
  projectOptions: Array<{ id: string; name: string; status: string; version: number }>
  selectedProject: WorkspaceProjectContext | null
  tasks: WorkspaceTaskSummary[]
  approvals: WorkspaceApprovalSummary[]
  artifacts: WorkspaceArtifactSummary[]
  recovery: WorkspaceViewModel['recovery']
  timeline: WorkspaceTimelineEntry[]
}
