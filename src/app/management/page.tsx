'use client'

import {
  Bell,
  Boxes,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Download,
  FolderKanban,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserRoundCog,
  Wrench,
} from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { FormEvent, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'

import InstancePanel from '@/components/instance-panel'
import { ConsolePageShell } from '@/components/console-page-shell'
import { PageLoadState } from '@/components/page-load-state'
import { OpsFrame } from '@/components/ops-frame'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import type {
  AgentSkillRow,
  CronJobRow,
  NotificationChannelRow,
  ProfileRow,
  ProjectApprovalRow,
  ProjectEventRow,
  MessageRow,
  ProjectMemoryRow,
  ProjectMemoryGovernanceRow,
  ProjectRow,
  ProjectTaskRow,
  ReviewCycleRow,
  DecisionLedgerEntryRow,
  GoalDriftEventRow,
  GoalIntentRow,
  GoalLinkRow,
  DurableWorkflowInstanceRow,
  SideEffectLedgerEntryRow,
  EpistemicCalibrationEventRow,
  EpistemicLedgerEntryRow,
  ServiceCatalogBindingRow,
  ServiceCatalogEntryRow,
  WorkflowOwnershipEventRow,
  WorkflowOwnershipRow,
  WorkflowMigrationRow,
  WorkIntakeItemRow,
  StaffingAssignmentRow,
  TeamCharterRow,
  WebhookSubscriptionRow,
  WorldStateItemRow,
} from '@/db/schema'

gsap.registerPlugin(useGSAP)

type CronJobsResponse = { jobs: CronJobRow[] } | { error: string }
type ReviewCyclesResponse = { cycles: ReviewCycleRow[] } | { error: string }
type WebhookSubscriptionsResponse = { subscriptions: WebhookSubscriptionRow[] } | { error: string }
type AgentSkillsResponse = { skills: AgentSkillRow[] } | { error: string }
type ProjectMemoriesResponse = { memories: ProjectMemoryRow[] } | { error: string }
type ProjectMemoryGovernanceResponse =
  | {
      items: ProjectMemoryGovernanceRow[]
      summary: {
        total: number
        active: number
        revoked: number
        expired: number
      }
      snapshot: {
        projectId: string
        summary: {
          total: number
          active: number
          revoked: number
          expired: number
        }
        retrievalOrder: Array<{
          memory: ProjectMemoryRow
          governance: ProjectMemoryGovernanceRow | null
          status: 'ACTIVE' | 'REVOKED' | 'EXPIRED' | 'UNGOVERNED'
          order: number
          reason: string | null
        }>
        invalidatedMemoryIds: string[]
        expiringSoonMemoryIds: string[]
        nextStep: string
      } | null
    }
  | { error: string }
type ProjectsResponse = { projects: ProjectRow[] } | { error: string }
type ProjectTasksResponse = { tasks: ProjectTaskRow[] } | { error: string }
type ProjectApprovalsResponse = { approvals: ProjectApprovalRow[] } | { error: string }
type ProjectEventsResponse = { events: ProjectEventRow[] } | { error: string }
type WorkflowStateResponse =
  | {
      workflows: DurableWorkflowInstanceRow[]
      snapshot: {
        conversationId: string
        generatedAt: number
        staleAfterMs: number
        total: number
        statusCounts: {
          queued: number
          running: number
          waiting: number
          complete: number
          failed: number
          aborted: number
          recovered: number
        }
        staleWorkflowIds: string[]
        leaseExpiringSoonWorkflowIds: string[]
        recoverableWorkflowIds: string[]
        nextStep: string
        workflows: DurableWorkflowInstanceRow[]
      } | null
    }
  | { error: string }
type SideEffectsResponse =
  | {
      conversationId: string
      summary: {
        total: number
        pending: number
        applied: number
        rejected: number
        failed: number
        compensated: number
        aborted: number
        recoverable: number
      }
      sideEffects: SideEffectLedgerEntryRow[]
      recoverable: SideEffectLedgerEntryRow[]
    }
  | { error: string }
type WorkflowMigrationsResponse =
  | {
      conversationId: string
      migrations: WorkflowMigrationRow[]
    }
  | { error: string }
type GoalGraphSummary = {
  totalGoals: number
  activeGoals: number
  supersededGoals: number
  blockedGoals: number
  completedGoals: number
  openDrifts: number
  resolvedDrifts: number
  driftState: 'clean' | 'needs_review' | 'drifted'
  blockers: string[]
}
type GoalGraphSnapshot = {
  project: ProjectRow
  nodes: Array<{
    goal: GoalIntentRow
    incoming: GoalLinkRow[]
    outgoing: GoalLinkRow[]
  }>
  driftEvents: GoalDriftEventRow[]
  summary: GoalGraphSummary
}
type GoalGraphResponse = GoalGraphSnapshot | { error: string }
type WorldStateSummary = {
  total: number
  desired: number
  observed: number
  drifted: number
  reconciliationState: 'clean' | 'needs_review' | 'drifted'
  driftedSubjects: string[]
}
type WorldStateReconciliationSnapshot = {
  project: ProjectRow
  items: WorldStateItemRow[]
  summary: WorldStateSummary
}
type WorldStateReconciliationResponse = WorldStateReconciliationSnapshot | { error: string }
type WorkflowOwnershipSummary = {
  total: number
  leaders: number
  contended: number
  released: number
  expired: number
  takeoverCount: number
  electionState: 'stable' | 'contended' | 'at_risk'
  riskScopes: string[]
}
type WorkflowOwnershipGraphSnapshot = {
  project: ProjectRow
  ownerships: WorkflowOwnershipRow[]
  events: WorkflowOwnershipEventRow[]
  summary: WorkflowOwnershipSummary
}
type WorkflowOwnershipGraphResponse = WorkflowOwnershipGraphSnapshot | { error: string }
type ServiceCatalogEntrySummary = {
  id: string
  projectId: string
  serviceName: string
  owningTeam: string
  contractVersion: string
  compatibilityWindow: string
  sloMs: number
  availabilityTargetBps: number
  contractSummary: string
  consumerTeams: string[]
  status: ServiceCatalogEntryRow['status']
  createdAt: number
  updatedAt: number
}
type ServiceCatalogBindingSummary = {
  id: string
  projectId: string
  providerServiceId: string
  consumerProjectId: string
  consumerTeam: string
  requiredVersion: string
  requiredCompatibilityWindow: string
  bindingStatus: ServiceCatalogBindingRow['bindingStatus']
  notes: string | null
  createdAt: number
  updatedAt: number
  versionAligned: boolean
  compatibilityAligned: boolean
}
type ServiceCatalogSummary = {
  projectId: string
  status: 'BLOCKED' | 'READY'
  reason: string | null
  totalServices: number
  totalBindings: number
  blockedBindings: number
  deprecatedServices: number
  services: ServiceCatalogEntrySummary[]
  bindings: ServiceCatalogBindingSummary[]
}
type ServiceCatalogResponse =
  | {
      ok: true
      summary: ServiceCatalogSummary
    }
  | { error: string }
type EpistemicLedgerSummary = {
  total: number
  open: number
  resolved: number
  rejected: number
  facts: number
  assumptions: number
  unknowns: number
  hypotheses: number
  uncalibrated: number
  calibrated: number
  overconfident: number
  underconfident: number
  unknownRegistryCount: number
  meanCalibrationDelta: number | null
  epistemicHealth: 'green' | 'amber' | 'red'
  unknownSubjects: string[]
}
type EpistemicLedgerGraphSnapshot = {
  project: ProjectRow
  entries: EpistemicLedgerEntryRow[]
  calibrationEvents: EpistemicCalibrationEventRow[]
  summary: EpistemicLedgerSummary
}
type EpistemicLedgerGraphResponse = EpistemicLedgerGraphSnapshot | { error: string }
type EvidenceAction = {
  id: string
  kind: 'resolve_unknown' | 'validate_assumption' | 'observe_world_state' | 'reconcile_world_state' | 'revisit_goal_drift'
  title: string
  subjectType: string
  subjectKey: string
  priority: 'high' | 'medium' | 'low'
  expectedInformationGain: number
  effort: number
  reason: string
  evidenceSources: string[]
}
type EvidenceAcquisitionSummary = {
  totalActions: number
  highPriority: number
  mediumPriority: number
  lowPriority: number
  expectedInformationGain: number
  focusAreas: string[]
  plannerState: 'idle' | 'active' | 'critical'
}
type EvidenceAcquisitionPlanSnapshot = {
  project: ProjectRow
  actions: EvidenceAction[]
  summary: EvidenceAcquisitionSummary
}
type EvidenceAcquisitionPlanResponse =
  | EvidenceAcquisitionPlanSnapshot
  | { error: string }
type DecisionLedgerReadiness = {
  status: 'BLOCKED' | 'READY'
  reason: string | null
  totalEntries: number
  highRiskEntries: number
  missingEvidenceEntries: number
}
type DecisionLedgerResponse =
  | {
      entries: DecisionLedgerEntryRow[]
      readiness: DecisionLedgerReadiness
    }
  | { error: string }
type WorkIntakeReadiness = {
  status: 'BLOCKED' | 'READY'
  reason: string | null
  totalItems: number
  openItems: number
  highestPriority: 'P0' | 'P1' | 'P2' | 'P3' | null
  cadence: 'ad-hoc' | 'daily' | 'weekly' | 'sprint' | null
  prioritySummary: Record<'P0' | 'P1' | 'P2' | 'P3', number>
  sourceTypeSummary: Record<'idea' | 'user' | 'issue' | 'ops' | 'approval', number>
  statusSummary: Record<'NEW' | 'ACCEPTED' | 'DEFERRED' | 'CONVERTED', number>
  blockers: string[]
  nextStep: string
}
type WorkIntakeResponse =
  | {
      items: WorkIntakeItemRow[]
      readiness: WorkIntakeReadiness
    }
  | { error: string }
type StaffingReadiness = {
  status: 'BLOCKED' | 'READY'
  reason: string | null
  totalAssignments: number
  openAssignments: number
  staffedAssignments: number
  handedOffAssignments: number
  missingBackups: number
  missingHandoverSummaries: number
  missingDependencyContracts: number
  capacitySummary: {
    requested: number
    averageCapacityPercent: number
  }
  dependencySummary: {
    linkedAssignments: number
    missingContracts: number
  }
  handoverSummary: {
    documentedAssignments: number
    missingDocuments: number
  }
  blockers: string[]
  nextStep: string
}
type StaffingResponse =
  | {
      assignments: StaffingAssignmentRow[]
      readiness: StaffingReadiness
    }
  | { error: string }
type ProjectScorecard = {
  projectId: string
  projectName: string
  projectGoal: string
  summary: {
    status: 'BLOCKED' | 'READY'
    blockers: string[]
    nextStep: string
  }
  performance: {
    total: number
    completed: number
    inProgress: number
    blocked: number
    completionRate: number
    statusSummary: {
      READY: number
      RUNNING: number
      WAITING_DEPENDENCY: number
      COMPLETED: number
      CANCELLED: number
    }
  }
  health: {
    workIntake: 'BLOCKED' | 'READY'
    staffing: 'BLOCKED' | 'READY'
    teamCharter: 'BLOCKED' | 'READY'
    decisionLedger: 'BLOCKED' | 'READY'
    overall: 'BLOCKED' | 'READY'
    blockers: string[]
  }
  finance: {
    budgetTokens: number | null
    budgetCostMicros: number | null
    spentTokens: number
    spentCostMicros: number
    tokenUtilizationPercent: number | null
    costUtilizationPercent: number | null
    remainingBudgetTokens: number | null
    remainingBudgetCostMicros: number | null
    stopLossTriggered: boolean
  }
  learning: {
    memories: number
    lessons: number
    conventions: number
    retros: number
    latestRetroAt: number | null
    recentLessons: string[]
    recentLessonSources: string[]
  }
}
type ProjectScorecardResponse =
  | {
      scorecard: ProjectScorecard
    }
  | { error: string }
type ProjectContextBrokerSummary = {
  projectId: string
  primaryConversationId: string | null
  status: 'BLOCKED' | 'READY'
  reason: string | null
  blockers: string[]
  nextStep: string
  snapshot: {
    conversationId: string
    conversationTitle: string
    totalMessages: number
    pinnedMessageIds: string[]
    latestSummary: {
      id: string
      createdAt: number
      coveredUntilCreatedAt: number
      coveredUntilMessageId: string
      summary: string
    } | null
    status: 'READY' | 'COMPACT_NEEDED'
    compactableMessageCount: number
    mergeCandidateCount: number
  } | null
  mergePreview: {
    conversationId: string
    candidateMessageIds: string[]
    candidateCount: number
  } | null
  compactionPlan: {
    conversationId: string
    generatedAt: number
    action: 'compact' | 'continue'
    reason: string
    nextStep: string
    snapshot: {
      conversationId: string
      conversationTitle: string
      totalMessages: number
      pinnedMessageIds: string[]
      latestSummary: {
        id: string
        createdAt: number
        coveredUntilCreatedAt: number
        coveredUntilMessageId: string
        summary: string
      } | null
      status: 'READY' | 'COMPACT_NEEDED'
      compactableMessageCount: number
      mergeCandidateCount: number
      recentMessages: Array<{
        id: string
        role: MessageRow['role']
        agentId: string | null
        createdAt: number
      }>
      tokenEstimate: number
    }
    candidateMessageIds: string[]
    candidateCount: number
    pinnedMessageIds: string[]
    coverage: {
      coveredUntilMessageId: string | null
      coveredUntilCreatedAt: number | null
    }
    mergeStrategy: {
      mode: 'single_summary' | 'batched'
      batchSize: number
      parallelBatches: number
    }
  } | null
}
type ProjectContextBrokerResponse =
  | {
      summary: ProjectContextBrokerSummary
    }
  | { error: string }
type AuthorityDomainSummary = {
  ownerId: string
  tier: 1 | 2 | 3
  escalationPath: string[]
  categories: Array<'scope' | 'release' | 'staffing' | 'risk' | 'escalation' | 'architecture' | 'ops'>
  decisions: number
  highRiskDecisions: number
  maxEscalationTier: number
  authorityBoundaries: string[]
}
type AuthoritySummary = {
  projectId: string
  status: 'BLOCKED' | 'READY'
  reason: string | null
  teamCharter: { authoritySummary: string; ownerId: string; teamName: string } | null
  totalDecisions: number
  highRiskDecisions: number
  delegatedDecisions: number
  escalatedDecisions: number
  maxEscalationTier: number
  policy: Array<{ tier: 1 | 2 | 3; role: string; scope: string; exceptionRule: string }>
  authorityTiers: Array<{ tier: 1 | 2 | 3; owners: string[] }>
  exceptions: Array<{ id: string; ownerId: string; title: string; severity: 'warn' | 'critical'; reason: string; resolution: string }>
  domains: AuthorityDomainSummary[]
}
type AuthorityResponse =
  | {
      summary: AuthoritySummary
    }
  | { error: string }
type LeadershipSummary = {
  projectId: string
  status: 'BLOCKED' | 'READY'
  reason: string | null
  blockers: string[]
  nextStep: string
  teamCharter: { teamName: string; ownerId: string; authoritySummary: string } | null
  decisionLedger: {
    status: 'BLOCKED' | 'READY'
    reason: string | null
    totalEntries: number
    highRiskEntries: number
    missingEvidenceEntries: number
  }
  authority: AuthoritySummary
}
type LeadershipResponse =
  | {
      summary: LeadershipSummary
    }
  | { error: string }
type ReadinessCoverageEntry = {
  capability: string
  required: boolean
  ownerAgentId: string | null
  notes: string | null
  status: 'SATISFIED' | 'UNASSIGNED' | 'OPTIONAL'
}
type CapabilityRowDraft = {
  capability: string
  required: boolean
  ownerAgentId: string
  notes: string
}
type TeamCharterReadiness = {
  status: 'BLOCKED' | 'READY'
  reason: string | null
  blockers: string[]
  missingCapabilities: string[]
  totalRequiredCapabilities: number
  satisfiedRequiredCapabilities: number
  coverageSummary: {
    required: number
    satisfied: number
    optional: number
    unassigned: number
  }
  nextStep: string
}
type TeamDomainSummary = {
  projectId: string
  status: 'BLOCKED' | 'READY'
  reason: string | null
  blockers: string[]
  nextStep: string
  startupStrategy: string[]
  teamCharter: {
    teamName: string
    mission: string
    outcomeContract: string
    ownerId: string
    authoritySummary: string
    exitCriteria: string[]
  } | null
  teamCharterReadiness: TeamCharterReadiness
  leadership: LeadershipSummary
  staffing: StaffingReadiness
  capabilityCoverage: ReadinessCoverageEntry[]
  gates: Array<{
    key: 'team-charter' | 'leadership' | 'staffing'
    title: string
    status: 'BLOCKED' | 'READY'
    reason: string | null
    blockers: string[]
    nextStep: string
  }>
}
type TeamDomainResponse =
  | {
      summary: TeamDomainSummary
    }
  | { error: string }
type ReadinessResponse =
  | {
      projectId: string
      status: 'BLOCKED' | 'READY'
      reason: string | null
      teamCharter: TeamCharterRow | null
      capabilityCoverage: ReadinessCoverageEntry[]
      coverageSummary: {
        required: number
        satisfied: number
        optional: number
        unassigned: number
      }
      requiredCapabilities: number
      satisfiedRequiredCapabilities: number
      missingCapabilities: string[]
      blockers: string[]
      nextStep: string
    }
  | { error: string }
type RuntimeProviderCatalogItem = {
  adapterName: 'claude-code' | 'codex' | 'custom' | 'mock'
  title: string
  description: string
  modelProviders: Array<'anthropic' | 'openai' | 'deepseek' | 'volcano-ark' | 'openai-compatible'>
  profile: 'local' | 'team' | 'enterprise'
  notes: string[]
}
type RuntimeProviderCatalogResponse =
  | {
      providers: RuntimeProviderCatalogItem[]
    }
  | { error: string }
type ProfileSummary = Pick<ProfileRow, 'id' | 'name' | 'isActive'>
type NotificationChannelSummary = Pick<NotificationChannelRow, 'id' | 'name' | 'type' | 'enabled'> & {
  hasSecret?: boolean
  hasTarget?: boolean
}

interface ManagementData {
  cronJobs: CronJobRow[]
  webhookSubscriptions: WebhookSubscriptionRow[]
  profiles: ProfileSummary[]
  notificationChannels: NotificationChannelSummary[]
  reviewCycles: ReviewCycleRow[]
  agentSkills: AgentSkillRow[]
  projectMemories: ProjectMemoryRow[]
  projectMemoryGovernanceItems: ProjectMemoryGovernanceRow[]
  projectMemoryGovernanceSummary: {
    total: number
    active: number
    revoked: number
    expired: number
  } | null
  projects: ProjectRow[]
  projectTasks: ProjectTaskRow[]
  projectApprovals: ProjectApprovalRow[]
  projectEvents: ProjectEventRow[]
  durableWorkflows: DurableWorkflowInstanceRow[]
  sideEffects: SideEffectLedgerEntryRow[]
  workflowMigrations: WorkflowMigrationRow[]
  decisionLedgerEntries: DecisionLedgerEntryRow[]
  decisionLedgerReadiness: DecisionLedgerReadiness | null
  workIntakeItems: WorkIntakeItemRow[]
  workIntakeReadiness: WorkIntakeReadiness | null
  staffingAssignments: StaffingAssignmentRow[]
  staffingReadiness: StaffingReadiness | null
  projectScorecard: ProjectScorecard | null
  contextBrokerSummary: ProjectContextBrokerSummary | null
  goalGraph: GoalGraphSnapshot | null
  worldState: WorldStateReconciliationSnapshot | null
  workflowOwnership: WorkflowOwnershipGraphSnapshot | null
  serviceCatalog: ServiceCatalogSummary | null
  epistemicLedger: EpistemicLedgerGraphSnapshot | null
  evidencePlan: EvidenceAcquisitionPlanSnapshot | null
  authoritySummary: AuthoritySummary | null
  leadershipSummary: LeadershipSummary | null
  teamCharter: TeamCharterRow | null
  teamCharterReadiness: TeamCharterReadiness | null
  teamDomainSummary: TeamDomainSummary | null
  runtimeProviders: RuntimeProviderCatalogItem[]
}

interface PaacEnterpriseAcceptanceCheck {
  id: string
  title: string
  domain: string
  passed: boolean
  evidence: string[]
  blockers: string[]
}

interface PaacEnterpriseAcceptanceRun {
  id: string
  projectId: string
  projectName: string
  releaseId: string
  deploymentProfile: 'team' | 'enterprise' | 'regulated'
  passed: boolean
  summary: string
  generatedAt: number
  checks: PaacEnterpriseAcceptanceCheck[]
}

interface PaacDeliveryDossierCheck {
  id: string
  title: string
  domain: string
  passed: boolean
  evidence: string[]
  blockers: string[]
}

interface PaacDeliveryDossierRun {
  id: string
  projectId: string
  projectName: string
  releaseId: string
  deploymentProfile: 'team' | 'enterprise' | 'regulated'
  passed: boolean
  summary: string
  generatedAt: number
  checks: PaacDeliveryDossierCheck[]
}

interface ManagementForms {
  cronName: string
  cronSchedule: string
  cronAgentId: string
  cronConversationId: string
  cronPrompt: string
  webhookName: string
  webhookPath: string
  webhookSecret: string
  webhookAgentId: string
  webhookConversationId: string
  webhookPrompt: string
  profileName: string
  profileDescription: string
  channelName: string
  channelType: NotificationChannelSummary['type']
  channelUrl: string
  channelSecret: string
  channelEmail: string
  channelTelegramToken: string
  channelTelegramChatId: string
  skillId: string
  skillName: string
  skillDescription: string
  skillContent: string
  skillAgentId: string
  skillKeywords: string
  skillTags: string
  memoryProjectId: string
  memorySearch: string
  memoryType: string
  memoryGovernanceMemoryId: string
  memoryGovernanceStatus: 'ACTIVE' | 'REVOKED' | 'EXPIRED'
  memoryGovernanceReason: string
  memoryGovernanceRevokedBy: string
  memoryGovernanceExpiresAt: string
  reviewAgentId: string
  reviewConversationId: string
  reviewPrompt: string
  teamCharterTeamName: string
  teamCharterMission: string
  teamCharterOutcomeContract: string
  teamCharterOwnerId: string
  teamCharterAuthoritySummary: string
  teamCharterExitCriteria: string
  decisionLedgerTitle: string
  decisionLedgerCategory: 'scope' | 'release' | 'staffing' | 'risk' | 'escalation' | 'architecture' | 'ops'
  decisionLedgerAuthorityBoundary: string
  decisionLedgerOwnerId: string
  decisionLedgerRiskLevel: 'low' | 'medium' | 'high'
  decisionLedgerEvidence: string
  decisionLedgerRollbackPlan: string
  decisionLedgerEscalationTier: string
  decisionLedgerDecisionStatus: 'PROPOSED' | 'APPROVED' | 'DELEGATED' | 'ESCALATED'
  decisionLedgerDecisionReason: string
  workIntakeTitle: string
  workIntakeDescription: string
  workIntakeSourceType: 'idea' | 'user' | 'issue' | 'ops' | 'approval'
  workIntakePriority: 'P0' | 'P1' | 'P2' | 'P3'
  workIntakeCadence: 'ad-hoc' | 'daily' | 'weekly' | 'sprint'
  workIntakeOwnerId: string
  workIntakeNotes: string
  staffingRoleName: string
  staffingAssigneeId: string
  staffingBackupAssigneeId: string
  staffingCapacityPercent: string
  staffingHandoverSummary: string
  staffingDependencyTeam: string
  staffingDependencyContract: string
  staffingStatus: 'OPEN' | 'STAFFED' | 'HANDED_OFF'
  projectName: string
  projectGoal: string
  activeProjectId: string
  taskTitle: string
  taskDependsOn: string
  taskLeaseOwner: string
  approvalRiskLevel: 'low' | 'medium' | 'high'
  approvalRequest: string
  workflowRecoveryStaleAfterMs: string
  sideEffectRecoveryReason: string
  workflowMigrationSourceRunId: string
  workflowMigrationTargetWorkflowName: string
  workflowMigrationTargetRunId: string
  workflowMigrationReason: string
}

const EMPTY_FORMS: ManagementForms = {
  cronName: '',
  cronSchedule: '1 day',
  cronAgentId: '',
  cronConversationId: '',
  cronPrompt: '',
  webhookName: '',
  webhookPath: '',
  webhookSecret: '',
  webhookAgentId: '',
  webhookConversationId: '',
  webhookPrompt: '',
  profileName: '',
  profileDescription: '',
  channelName: '',
  channelType: 'webhook',
  channelUrl: '',
  channelSecret: '',
  channelEmail: '',
  channelTelegramToken: '',
  channelTelegramChatId: '',
  skillId: '',
  skillName: '',
  skillDescription: '',
  skillContent: '',
  skillAgentId: '',
  skillKeywords: '',
  skillTags: '',
  memoryProjectId: '',
  memorySearch: '',
  memoryType: '',
  memoryGovernanceMemoryId: '',
  memoryGovernanceStatus: 'ACTIVE',
  memoryGovernanceReason: '',
  memoryGovernanceRevokedBy: '',
  memoryGovernanceExpiresAt: '',
  reviewAgentId: '',
  reviewConversationId: '',
  reviewPrompt: '',
  teamCharterTeamName: '',
  teamCharterMission: '',
  teamCharterOutcomeContract: '',
  teamCharterOwnerId: '',
  teamCharterAuthoritySummary: '',
  teamCharterExitCriteria: '',
  decisionLedgerTitle: '',
  decisionLedgerCategory: 'release',
  decisionLedgerAuthorityBoundary: '',
  decisionLedgerOwnerId: '',
  decisionLedgerRiskLevel: 'medium',
  decisionLedgerEvidence: '',
  decisionLedgerRollbackPlan: '',
  decisionLedgerEscalationTier: '1',
  decisionLedgerDecisionStatus: 'PROPOSED',
  decisionLedgerDecisionReason: '',
  workIntakeTitle: '',
  workIntakeDescription: '',
  workIntakeSourceType: 'idea',
  workIntakePriority: 'P2',
  workIntakeCadence: 'ad-hoc',
  workIntakeOwnerId: '',
  workIntakeNotes: '',
  staffingRoleName: '',
  staffingAssigneeId: '',
  staffingBackupAssigneeId: '',
  staffingCapacityPercent: '100',
  staffingHandoverSummary: '',
  staffingDependencyTeam: '',
  staffingDependencyContract: '',
  staffingStatus: 'OPEN',
  projectName: '',
  projectGoal: '',
  activeProjectId: '',
  taskTitle: '',
  taskDependsOn: '',
  taskLeaseOwner: 'operator',
  approvalRiskLevel: 'medium',
  approvalRequest: '{"action":"review"}',
  workflowRecoveryStaleAfterMs: '300000',
  sideEffectRecoveryReason: 'manual recovery',
  workflowMigrationSourceRunId: '',
  workflowMigrationTargetWorkflowName: '',
  workflowMigrationTargetRunId: '',
  workflowMigrationReason: '',
}

export default function ManagementPage() {
  const [data, setData] = useState<ManagementData>({
    cronJobs: [],
    webhookSubscriptions: [],
    profiles: [],
    notificationChannels: [],
    reviewCycles: [],
    agentSkills: [],
    projectMemories: [],
    projectMemoryGovernanceItems: [],
    projectMemoryGovernanceSummary: null,
    projects: [],
    projectTasks: [],
    projectApprovals: [],
    projectEvents: [],
    durableWorkflows: [],
    sideEffects: [],
    workflowMigrations: [],
    decisionLedgerEntries: [],
    decisionLedgerReadiness: null,
    workIntakeItems: [],
    workIntakeReadiness: null,
    staffingAssignments: [],
    staffingReadiness: null,
    projectScorecard: null,
    contextBrokerSummary: null,
    goalGraph: null,
    worldState: null,
    workflowOwnership: null,
    serviceCatalog: null,
    epistemicLedger: null,
    evidencePlan: null,
    authoritySummary: null,
    leadershipSummary: null,
    teamCharter: null,
    teamCharterReadiness: null,
    teamDomainSummary: null,
    runtimeProviders: [],
  })
  const [forms, setForms] = useState<ManagementForms>(EMPTY_FORMS)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [acceptanceRun, setAcceptanceRun] = useState<PaacEnterpriseAcceptanceRun | null>(null)
  const [deliveryDossierRun, setDeliveryDossierRun] = useState<PaacDeliveryDossierRun | null>(null)
  const [teamCharterCapabilityRows, setTeamCharterCapabilityRows] = useState<CapabilityRowDraft[]>([])
  const heroRef = useRef<HTMLDivElement>(null)
  const pageRef = useRef<HTMLDivElement>(null)

  const activeProfiles = useMemo(() => data.profiles.filter((profile) => profile.isActive).length, [data.profiles])
  const enabledChannels = useMemo(
    () => data.notificationChannels.filter((channel) => channel.enabled).length,
    [data.notificationChannels],
  )
  const enabledCronJobs = useMemo(() => data.cronJobs.filter((job) => job.enabled).length, [data.cronJobs])
  const openReviewCycles = useMemo(
    () => data.reviewCycles.filter((cycle) => cycle.status !== 'completed' && cycle.status !== 'rejected').length,
    [data.reviewCycles],
  )
  const pendingApprovals = useMemo(
    () => data.projectApprovals.filter((approval) => approval.status === 'PENDING').length,
    [data.projectApprovals],
  )
  const blockedTasks = useMemo(
    () => data.projectTasks.filter((task) => task.status !== 'COMPLETED' && task.status !== 'CANCELLED').length,
    [data.projectTasks],
  )
  const activeProject = useMemo(
    () => data.projects.find((project) => project.id === forms.activeProjectId) ?? null,
    [data.projects, forms.activeProjectId],
  )
  const decisionLedgerReadiness = data.decisionLedgerReadiness
  const decisionLedgerReady = decisionLedgerReadiness?.status === 'READY'
  const decisionLedgerBlocked = Boolean(forms.activeProjectId.trim()) && !decisionLedgerReady
  const workIntakeReadiness = data.workIntakeReadiness
  const workIntakeReady = workIntakeReadiness?.status === 'READY'
  const workIntakeBlocked = Boolean(forms.activeProjectId.trim()) && !workIntakeReady
  const staffingReadiness = data.staffingReadiness
  const staffingReady = staffingReadiness?.status === 'READY'
  const staffingBlocked = Boolean(forms.activeProjectId.trim()) && !staffingReady
  const projectScorecard = data.projectScorecard
  const contextBrokerSummary = data.contextBrokerSummary
  const goalGraph = data.goalGraph
  const worldState = data.worldState
  const workflowOwnership = data.workflowOwnership
  const serviceCatalog = data.serviceCatalog
  const epistemicLedger = data.epistemicLedger
  const evidencePlan = data.evidencePlan
  const authoritySummary = data.authoritySummary
  const leadershipSummary = data.leadershipSummary
  const criticalAuthorityExceptions = authoritySummary?.exceptions.filter((exception) => exception.severity === 'critical') ?? []
  const teamCharterReadiness = data.teamCharterReadiness
  const teamCharterReady = teamCharterReadiness?.status === 'READY'
  const teamCharterBlocked = Boolean(forms.activeProjectId.trim()) && !teamCharterReady

  useGSAP(
    () => {
      const root = pageRef.current
      const hero = heroRef.current
      if (!root || !hero) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

      const cards = hero.querySelectorAll<HTMLElement>('[data-management-hero-card]')
      const surfaces = Array.from(root.querySelectorAll<HTMLElement>('[data-management-surface]')).slice(0, 4)
      const tl = gsap.timeline({ defaults: { ease: 'power2.out' } })

      tl.fromTo(hero, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.42 })
      tl.fromTo(
        cards,
        { opacity: 0, y: 12, scale: 0.985 },
        { opacity: 1, y: 0, scale: 1, duration: 0.34, stagger: 0.05 },
        '<0.05',
      )
      if (surfaces.length > 0) {
        tl.fromTo(
          surfaces,
          { opacity: 0, y: 14, scale: 0.992 },
          { opacity: 1, y: 0, scale: 1, duration: 0.36, stagger: 0.045 },
          '<0.08',
        )
      }

      gsap.to(cards, {
        y: -4,
        duration: 4.8,
        ease: 'sine.inOut',
        repeat: -1,
        yoyo: true,
        stagger: 0.08,
        delay: 0.15,
      })

      if (surfaces.length > 0) {
        gsap.to(surfaces, {
          y: -2,
          duration: 5.2,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
          stagger: 0.11,
          delay: 0.35,
        })
      }
    },
    {
      scope: pageRef,
      dependencies: [activeProfiles, enabledChannels, enabledCronJobs, openReviewCycles],
      revertOnUpdate: true,
    },
  )

  async function loadManagementData(override?: { projectId?: string; search?: string; type?: string; activeProjectId?: string }) {
    setError(null)
    const projectId = override?.projectId ?? forms.memoryProjectId
    const search = override?.search ?? forms.memorySearch
    const type = override?.type ?? forms.memoryType
    const memoryParams = new URLSearchParams()
    if (projectId.trim()) memoryParams.set('projectId', projectId.trim())
    if (search.trim()) memoryParams.set('q', search.trim())
    if (type.trim()) memoryParams.set('type', type.trim())
    const memoryUrl = memoryParams.size > 0 ? `/api/project-memories?${memoryParams}` : '/api/project-memories'
    const activeProjectId = (override?.activeProjectId ?? forms.activeProjectId).trim()

    const [ 
      cronJobs,
      webhookSubscriptions,
      profiles,
      notificationChannels,
      reviewCycles,
      agentSkills,
      projectMemories,
      memoryGovernance,
      projects,
      projectTasks,
      projectApprovals,
      projectEvents,
      decisionLedger,
      workIntake,
      staffing,
      scorecard,
      contextBroker,
      authority,
      leadership,
      goalGraph,
      worldState,
      workflowOwnership,
      serviceCatalog,
      epistemicLedger,
      evidencePlan,
      readiness,
      teamDomain,
      runtimeProviders,
    ] = await Promise.all([
      fetchJson<CronJobsResponse>('/api/cron-jobs'),
      fetchJson<WebhookSubscriptionsResponse>('/api/webhook-subscriptions'),
      fetchJson<ProfileSummary[] | { error: string }>('/api/profiles'),
      fetchJson<NotificationChannelSummary[] | { error: string }>('/api/notification-channels'),
      fetchJson<ReviewCyclesResponse>('/api/review-cycles'),
      fetchJson<AgentSkillsResponse>('/api/agent-skills'),
      fetchJson<ProjectMemoriesResponse>(memoryUrl),
      activeProjectId
        ? fetchJson<ProjectMemoryGovernanceResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/memory-governance`)
        : Promise.resolve({
            items: [],
            summary: {
              total: 0,
              active: 0,
              revoked: 0,
              expired: 0,
            },
            snapshot: null,
          } as ProjectMemoryGovernanceResponse),
      fetchJson<ProjectsResponse>('/api/projects'),
      activeProjectId
        ? fetchJson<ProjectTasksResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/tasks`)
        : Promise.resolve({ tasks: [] }),
      activeProjectId
        ? fetchJson<ProjectApprovalsResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/approvals`)
        : Promise.resolve({ approvals: [] }),
      activeProjectId
        ? fetchJson<ProjectEventsResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/events`)
        : Promise.resolve({ events: [] }),
      activeProjectId
        ? fetchJson<DecisionLedgerResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/decision-ledger`)
        : Promise.resolve({
            entries: [],
            readiness: {
              status: 'BLOCKED',
              reason: 'Select a project to evaluate decision readiness',
              totalEntries: 0,
              highRiskEntries: 0,
              missingEvidenceEntries: 0,
            },
          } as DecisionLedgerResponse),
      activeProjectId
        ? fetchJson<WorkIntakeResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/work-intake`)
        : Promise.resolve({
            items: [],
            readiness: {
              status: 'BLOCKED',
              reason: 'Select a project to evaluate work intake',
              totalItems: 0,
              openItems: 0,
              highestPriority: null,
              cadence: null,
              prioritySummary: { P0: 0, P1: 0, P2: 0, P3: 0 },
              sourceTypeSummary: { idea: 0, user: 0, issue: 0, ops: 0, approval: 0 },
              statusSummary: { NEW: 0, ACCEPTED: 0, DEFERRED: 0, CONVERTED: 0 },
              blockers: [],
              nextStep: 'Select a project to evaluate work intake',
            },
          } as WorkIntakeResponse),
      activeProjectId
        ? fetchJson<StaffingResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/staffing`)
        : Promise.resolve({
            assignments: [],
            readiness: {
              status: 'BLOCKED',
              reason: 'Select a project to evaluate staffing',
              totalAssignments: 0,
              openAssignments: 0,
              staffedAssignments: 0,
              handedOffAssignments: 0,
              missingBackups: 0,
              missingHandoverSummaries: 0,
              missingDependencyContracts: 0,
              capacitySummary: {
                requested: 0,
                averageCapacityPercent: 0,
              },
              dependencySummary: {
                linkedAssignments: 0,
                missingContracts: 0,
              },
              handoverSummary: {
                documentedAssignments: 0,
                missingDocuments: 0,
              },
              blockers: [],
              nextStep: 'Select a project to evaluate staffing',
            },
          } as StaffingResponse),
      activeProjectId
        ? fetchJson<ProjectScorecardResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/scorecard`)
        : Promise.resolve({
            scorecard: {
              projectId: activeProjectId,
              projectName: '',
              projectGoal: '',
              summary: { status: 'BLOCKED', blockers: ['Select a project to evaluate scorecard'], nextStep: 'Select a project to evaluate scorecard' },
              performance: {
                total: 0,
                completed: 0,
                inProgress: 0,
                blocked: 0,
                completionRate: 0,
                statusSummary: { READY: 0, RUNNING: 0, WAITING_DEPENDENCY: 0, COMPLETED: 0, CANCELLED: 0 },
              },
              health: {
                workIntake: 'BLOCKED',
                staffing: 'BLOCKED',
                teamCharter: 'BLOCKED',
                decisionLedger: 'BLOCKED',
                overall: 'BLOCKED',
                blockers: ['Select a project to evaluate scorecard'],
              },
              finance: {
                budgetTokens: null,
                budgetCostMicros: null,
                spentTokens: 0,
                spentCostMicros: 0,
                tokenUtilizationPercent: null,
                costUtilizationPercent: null,
                remainingBudgetTokens: null,
                remainingBudgetCostMicros: null,
                stopLossTriggered: false,
              },
              learning: {
                memories: 0,
                lessons: 0,
                conventions: 0,
                retros: 0,
                latestRetroAt: null,
                recentLessons: [],
                recentLessonSources: [],
              },
            },
          } as ProjectScorecardResponse),
      activeProjectId
        ? fetchJson<ProjectContextBrokerResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/context-broker`)
        : Promise.resolve({
            summary: {
              projectId: activeProjectId,
              primaryConversationId: null,
              status: 'BLOCKED',
              reason: 'Select a project to evaluate context broker readiness',
              blockers: [],
              nextStep: 'Select a project to evaluate context broker readiness',
              snapshot: null,
              mergePreview: null,
              compactionPlan: null,
            },
          } as ProjectContextBrokerResponse),
      activeProjectId
        ? fetchJson<AuthorityResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/authority`)
        : Promise.resolve({
            summary: {
              projectId: activeProjectId,
              status: 'BLOCKED',
              reason: 'Select a project to evaluate authority boundaries',
              teamCharter: null,
              totalDecisions: 0,
              highRiskDecisions: 0,
              delegatedDecisions: 0,
              escalatedDecisions: 0,
              maxEscalationTier: 0,
              policy: [],
              authorityTiers: [],
              exceptions: [],
              domains: [],
            },
          } as AuthorityResponse),
      activeProjectId
        ? fetchJson<LeadershipResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/leadership`)
        : Promise.resolve({
            summary: {
              projectId: activeProjectId,
              status: 'BLOCKED',
              reason: 'Select a project to evaluate leadership',
              blockers: [],
              nextStep: 'Select a project to evaluate leadership',
              teamCharter: null,
              decisionLedger: {
                status: 'BLOCKED',
                reason: 'Select a project to evaluate leadership',
                totalEntries: 0,
                highRiskEntries: 0,
                missingEvidenceEntries: 0,
              },
              authority: {
                projectId: activeProjectId,
                status: 'BLOCKED',
                reason: 'Select a project to evaluate authority boundaries',
                teamCharter: null,
                totalDecisions: 0,
                highRiskDecisions: 0,
                delegatedDecisions: 0,
                escalatedDecisions: 0,
                maxEscalationTier: 0,
                policy: [],
                authorityTiers: [],
                exceptions: [],
                domains: [],
              },
            },
          } as LeadershipResponse),
      activeProjectId
        ? fetchJson<GoalGraphResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/goal-ledger`)
        : Promise.resolve({
            project: {
              id: activeProjectId,
              name: '',
              goal: '',
              status: 'DRAFT',
              primaryConversationId: null,
              createdAt: 0,
              updatedAt: 0,
            } as ProjectRow,
            nodes: [],
            driftEvents: [],
            summary: {
              totalGoals: 0,
              activeGoals: 0,
              supersededGoals: 0,
              blockedGoals: 0,
              completedGoals: 0,
              openDrifts: 0,
              resolvedDrifts: 0,
              driftState: 'clean',
              blockers: [],
            },
          } as GoalGraphResponse),
      activeProjectId
        ? fetchJson<WorldStateReconciliationResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/world-state`)
        : Promise.resolve({
            project: {
              id: activeProjectId,
              name: '',
              goal: '',
              status: 'DRAFT',
              primaryConversationId: null,
              createdAt: 0,
              updatedAt: 0,
            } as ProjectRow,
            items: [],
            summary: {
              total: 0,
              desired: 0,
              observed: 0,
              drifted: 0,
              reconciliationState: 'clean',
              driftedSubjects: [],
            },
          } as WorldStateReconciliationResponse),
      activeProjectId
        ? fetchJson<WorkflowOwnershipGraphResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/workflow-ownership`)
        : Promise.resolve({
            project: {
              id: activeProjectId,
              name: '',
              goal: '',
              status: 'DRAFT',
              primaryConversationId: null,
              createdAt: 0,
              updatedAt: 0,
            } as ProjectRow,
            ownerships: [],
            events: [],
            summary: {
              total: 0,
              leaders: 0,
              contended: 0,
              released: 0,
              expired: 0,
              takeoverCount: 0,
              electionState: 'stable',
              riskScopes: [],
            },
          } as WorkflowOwnershipGraphResponse),
      activeProjectId
        ? fetchJson<ServiceCatalogResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/service-catalog`)
        : Promise.resolve({
            ok: true,
            summary: {
              projectId: activeProjectId,
              status: 'BLOCKED',
              reason: 'Select a project to evaluate service catalog',
              totalServices: 0,
              totalBindings: 0,
              blockedBindings: 0,
              deprecatedServices: 0,
              services: [],
              bindings: [],
            },
          } as ServiceCatalogResponse),
      activeProjectId
        ? fetchJson<EpistemicLedgerGraphResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/epistemic-ledger`)
        : Promise.resolve({
            project: {
              id: activeProjectId,
              name: '',
              goal: '',
              status: 'DRAFT',
              primaryConversationId: null,
              createdAt: 0,
              updatedAt: 0,
            } as ProjectRow,
            entries: [],
            calibrationEvents: [],
            summary: {
              total: 0,
              open: 0,
              resolved: 0,
              rejected: 0,
              facts: 0,
              assumptions: 0,
              unknowns: 0,
              hypotheses: 0,
              uncalibrated: 0,
              calibrated: 0,
              overconfident: 0,
              underconfident: 0,
              unknownRegistryCount: 0,
              meanCalibrationDelta: null,
              epistemicHealth: 'green',
              unknownSubjects: [],
            },
          } as EpistemicLedgerGraphResponse),
      activeProjectId
        ? fetchJson<EvidenceAcquisitionPlanResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/evidence-planner`)
        : Promise.resolve({
            project: {
              id: activeProjectId,
              name: '',
              goal: '',
              status: 'DRAFT',
              primaryConversationId: null,
              createdAt: 0,
              updatedAt: 0,
            } as ProjectRow,
            actions: [],
            summary: {
              totalActions: 0,
              highPriority: 0,
              mediumPriority: 0,
              lowPriority: 0,
              expectedInformationGain: 0,
              focusAreas: [],
              plannerState: 'idle',
            },
          } as EvidenceAcquisitionPlanResponse),
      activeProjectId
        ? fetchJson<ReadinessResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/readiness`)
        : Promise.resolve({
            projectId: activeProjectId,
            status: 'BLOCKED',
            reason: 'Select a project to evaluate readiness',
            teamCharter: null,
            capabilityCoverage: [],
            coverageSummary: {
              required: 0,
              satisfied: 0,
              optional: 0,
              unassigned: 0,
            },
            requiredCapabilities: 0,
            satisfiedRequiredCapabilities: 0,
            missingCapabilities: [],
            blockers: [],
            nextStep: 'Select a project to evaluate readiness',
          } as ReadinessResponse),
      activeProjectId
        ? fetchJson<TeamDomainResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/team-domain`)
        : Promise.resolve({
            error: 'Select a project to evaluate team domain',
          } as TeamDomainResponse),
      fetchJson<RuntimeProviderCatalogResponse>('/api/runtime/providers'),
    ])

    setData((current) => ({
      cronJobs: 'jobs' in cronJobs ? cronJobs.jobs : [],
      webhookSubscriptions: 'subscriptions' in webhookSubscriptions ? webhookSubscriptions.subscriptions : [],
      profiles: Array.isArray(profiles) ? profiles : [],
      notificationChannels: Array.isArray(notificationChannels) ? notificationChannels : [],
      reviewCycles: 'cycles' in reviewCycles ? reviewCycles.cycles : [],
      agentSkills: 'skills' in agentSkills ? agentSkills.skills : [],
      projectMemories: 'memories' in projectMemories ? projectMemories.memories : [],
      projectMemoryGovernanceItems: 'items' in memoryGovernance ? memoryGovernance.items : [],
      projectMemoryGovernanceSummary: 'items' in memoryGovernance ? memoryGovernance.summary : null,
      projects: 'projects' in projects ? projects.projects : [],
      projectTasks: 'tasks' in projectTasks ? projectTasks.tasks : [],
      projectApprovals: 'approvals' in projectApprovals ? projectApprovals.approvals : [],
      projectEvents: 'events' in projectEvents ? projectEvents.events : [],
      durableWorkflows: current.durableWorkflows,
      sideEffects: current.sideEffects,
      workflowMigrations: current.workflowMigrations,
      decisionLedgerEntries: 'entries' in decisionLedger ? decisionLedger.entries : [],
      decisionLedgerReadiness: 'entries' in decisionLedger ? decisionLedger.readiness : null,
      workIntakeItems: 'items' in workIntake ? workIntake.items : [],
      workIntakeReadiness: 'items' in workIntake ? workIntake.readiness : null,
      staffingAssignments: 'assignments' in staffing ? staffing.assignments : [],
      staffingReadiness: 'assignments' in staffing ? staffing.readiness : null,
      projectScorecard: 'scorecard' in scorecard ? scorecard.scorecard : null,
      contextBrokerSummary: 'summary' in contextBroker ? contextBroker.summary : null,
      authoritySummary: 'summary' in authority ? authority.summary : null,
      leadershipSummary: 'summary' in leadership ? leadership.summary : null,
      goalGraph: 'summary' in goalGraph ? goalGraph : null,
      worldState: 'summary' in worldState ? worldState : null,
      workflowOwnership: 'summary' in workflowOwnership ? workflowOwnership : null,
      serviceCatalog: 'ok' in serviceCatalog && serviceCatalog.ok ? serviceCatalog.summary : null,
      epistemicLedger: 'summary' in epistemicLedger ? epistemicLedger : null,
      evidencePlan: 'summary' in evidencePlan ? evidencePlan : null,
      teamCharter: 'teamCharter' in readiness ? readiness.teamCharter : null,
      teamCharterReadiness: 'teamCharter' in readiness ? {
        status: readiness.status,
        reason: readiness.reason,
        blockers: readiness.blockers,
        missingCapabilities: readiness.missingCapabilities,
        totalRequiredCapabilities: readiness.requiredCapabilities,
        satisfiedRequiredCapabilities: readiness.satisfiedRequiredCapabilities,
        coverageSummary: readiness.coverageSummary,
        nextStep: readiness.nextStep,
      } : null,
      teamDomainSummary: 'summary' in teamDomain ? teamDomain.summary : null,
      runtimeProviders: 'providers' in runtimeProviders ? runtimeProviders.providers : [],
    }))

    if ('teamCharter' in readiness) {
      syncTeamCharterForm(readiness.teamCharter)
    }

    const errors = [
      'error' in cronJobs ? `Cron jobs: ${cronJobs.error}` : null,
      'error' in webhookSubscriptions ? `Webhooks: ${webhookSubscriptions.error}` : null,
      !Array.isArray(profiles) && 'error' in profiles ? `Profiles: ${profiles.error}` : null,
      !Array.isArray(notificationChannels) && 'error' in notificationChannels
        ? `Notifications: ${notificationChannels.error}`
        : null,
      'error' in reviewCycles ? `Review cycles: ${reviewCycles.error}` : null,
      'error' in agentSkills ? `Skills: ${agentSkills.error}` : null,
      'error' in projectMemories ? `Project memory: ${projectMemories.error}` : null,
      'error' in memoryGovernance ? `Memory governance: ${memoryGovernance.error}` : null,
      'error' in projects ? `Projects: ${projects.error}` : null,
      'error' in projectTasks ? `Project tasks: ${projectTasks.error}` : null,
      'error' in projectApprovals ? `Project approvals: ${projectApprovals.error}` : null,
      'error' in projectEvents ? `Project events: ${projectEvents.error}` : null,
      'error' in decisionLedger ? `Decision ledger: ${decisionLedger.error}` : null,
      'error' in workIntake ? `Work intake: ${workIntake.error}` : null,
      'error' in staffing ? `Staffing: ${staffing.error}` : null,
      'error' in scorecard ? `Scorecard: ${scorecard.error}` : null,
      'error' in contextBroker ? `Context broker: ${contextBroker.error}` : null,
      'error' in authority ? `Authority: ${authority.error}` : null,
      'error' in leadership ? `Leadership: ${leadership.error}` : null,
      'error' in goalGraph ? `Goal graph: ${goalGraph.error}` : null,
      'error' in worldState ? `World state: ${worldState.error}` : null,
      'error' in workflowOwnership ? `Workflow ownership: ${workflowOwnership.error}` : null,
      'error' in serviceCatalog ? `Service catalog: ${serviceCatalog.error}` : null,
      'error' in epistemicLedger ? `Epistemic ledger: ${epistemicLedger.error}` : null,
      'error' in evidencePlan ? `Evidence plan: ${evidencePlan.error}` : null,
      'error' in readiness ? `Readiness: ${readiness.error}` : null,
      'error' in teamDomain && teamDomain.error !== 'Select a project to evaluate team domain'
        ? `Team domain: ${teamDomain.error}`
        : null,
      'error' in runtimeProviders ? `Runtime providers: ${runtimeProviders.error}` : null,
    ].filter(Boolean)

    if (errors.length > 0) setError(errors.join(' · '))
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void loadManagementData()
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // Initial management snapshot only; filters reload through the search form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    let cancelled = false
    const conversationId = activeProject?.primaryConversationId?.trim() ?? ''
    if (!conversationId) {
      setData((current) => ({ ...current, durableWorkflows: [] }))
      return () => {
        cancelled = true
      }
    }

    void fetchJson<WorkflowStateResponse>(`/api/conversations/${encodeURIComponent(conversationId)}/workflow-state`)
      .then((response) => {
        if (cancelled) return
        setData((current) => ({
          ...current,
          durableWorkflows: 'workflows' in response ? response.workflows : [],
        }))
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      })

    return () => {
      cancelled = true
    }
  }, [activeProject?.primaryConversationId])

  useEffect(() => {
    let cancelled = false
    const conversationId = activeProject?.primaryConversationId?.trim() ?? ''
    if (!conversationId) {
      setData((current) => ({ ...current, sideEffects: [] }))
      return () => {
        cancelled = true
      }
    }

    void fetchJson<SideEffectsResponse>(`/api/conversations/${encodeURIComponent(conversationId)}/side-effects`)
      .then((response) => {
        if (cancelled) return
        setData((current) => ({
          ...current,
          sideEffects: 'sideEffects' in response ? response.sideEffects : [],
        }))
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      })

    return () => {
      cancelled = true
    }
  }, [activeProject?.primaryConversationId])

  useEffect(() => {
    let cancelled = false
    const conversationId = activeProject?.primaryConversationId?.trim() ?? ''
    if (!conversationId) {
      setData((current) => ({ ...current, workflowMigrations: [] }))
      return () => {
        cancelled = true
      }
    }

    void fetchJson<WorkflowMigrationsResponse>(`/api/conversations/${encodeURIComponent(conversationId)}/workflow-migrations`)
      .then((response) => {
        if (cancelled) return
        setData((current) => ({
          ...current,
          workflowMigrations: 'migrations' in response ? response.migrations : [],
        }))
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      })

    return () => {
      cancelled = true
    }
  }, [activeProject?.primaryConversationId])

  function updateForm<K extends keyof ManagementForms>(key: K, value: ManagementForms[K]) {
    setForms((current) => ({ ...current, [key]: value }))
  }

  function syncTeamCharterForm(teamCharter: TeamCharterRow | null) {
    const capabilityRows = teamCharter?.capabilityCoverage?.length
      ? teamCharter.capabilityCoverage.map((entry) => ({
          capability: entry.capability,
          required: entry.required !== false,
          ownerAgentId: entry.ownerAgentId ?? '',
          notes: entry.notes ?? '',
        }))
      : [{ capability: '', required: true, ownerAgentId: '', notes: '' }]
    setForms((current) => ({
      ...current,
      teamCharterTeamName: teamCharter?.teamName ?? '',
      teamCharterMission: teamCharter?.mission ?? '',
      teamCharterOutcomeContract: teamCharter?.outcomeContract ?? '',
      teamCharterOwnerId: teamCharter?.ownerId ?? '',
      teamCharterAuthoritySummary: teamCharter?.authoritySummary ?? '',
      teamCharterExitCriteria: teamCharter?.exitCriteria?.join('\n') ?? '',
    }))
    setTeamCharterCapabilityRows(capabilityRows)
  }

  async function withBusy(key: string, action: () => Promise<void>) {
    setBusy(key)
    setError(null)
    setNotice(null)
    try {
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  async function handleCreateCronJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('cron', async () => {
      await postJson('/api/cron-jobs', {
        name: forms.cronName.trim(),
        schedule: forms.cronSchedule.trim(),
        agentId: forms.cronAgentId.trim(),
        conversationId: forms.cronConversationId.trim(),
        prompt: forms.cronPrompt.trim(),
        skillIds: [],
        enabled: true,
      })
      setForms((current) => ({ ...current, cronName: '', cronPrompt: '' }))
      await loadManagementData()
    })
  }

  async function handleCreateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('profile', async () => {
      await postJson('/api/profiles', {
        name: forms.profileName.trim(),
        description: forms.profileDescription.trim(),
        config: {},
        isActive: false,
      })
      setForms((current) => ({ ...current, profileName: '', profileDescription: '' }))
      await loadManagementData()
    })
  }

  async function handleCreateWebhook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('webhook', async () => {
      await postJson('/api/webhook-subscriptions', {
        name: forms.webhookName.trim(),
        path: forms.webhookPath.trim().replace(/^\/+/, ''),
        secret: forms.webhookSecret.trim(),
        agentId: forms.webhookAgentId.trim(),
        conversationId: forms.webhookConversationId.trim(),
        prompt: forms.webhookPrompt.trim(),
        skillIds: [],
        enabled: true,
      })
      setForms((current) => ({ ...current, webhookName: '', webhookPath: '', webhookSecret: '', webhookPrompt: '' }))
      await loadManagementData()
    })
  }

  async function handleCreateNotificationChannel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('notification', async () => {
      const config = buildNotificationChannelConfig(forms)
      if (!config) {
        throw new Error(`Missing required config for ${forms.channelType} channel`)
      }
      await postJson('/api/notification-channels', {
        name: forms.channelName.trim(),
        type: forms.channelType,
        config,
        enabled: true,
      })
      setForms((current) => ({
        ...current,
        channelName: '',
        channelUrl: '',
        channelSecret: '',
        channelEmail: '',
        channelTelegramToken: '',
        channelTelegramChatId: '',
      }))
      await loadManagementData()
    })
  }

  async function handleSaveSkill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('skill', async () => {
      const body = {
        id: forms.skillId || undefined,
        name: forms.skillName.trim(),
        description: forms.skillDescription.trim(),
        content: forms.skillContent.trim(),
        agentId: forms.skillAgentId.trim() || null,
        triggerKeywords: splitList(forms.skillKeywords),
        tags: splitList(forms.skillTags),
      }
      const response = await fetch('/api/agent-skills', {
        method: forms.skillId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const payload = (await response.json().catch(() => ({}))) as { skill?: AgentSkillRow; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      const saved = payload.skill
      setForms((current) => ({
        ...current,
        skillId: saved?.id ?? '',
        skillName: saved?.name ?? current.skillName,
        skillDescription: saved?.description ?? current.skillDescription,
        skillContent: saved?.content ?? current.skillContent,
        skillAgentId: saved?.agentId ?? '',
        skillKeywords: saved?.triggerKeywords.join(', ') ?? current.skillKeywords,
        skillTags: saved?.tags.join(', ') ?? current.skillTags,
      }))
      setNotice('Skill saved')
      await loadManagementData()
    })
  }

  async function deleteSkill(id: string) {
    await withBusy(`skill-delete-${id}`, async () => {
      await deleteJson(`/api/agent-skills?id=${encodeURIComponent(id)}`)
      await loadManagementData()
    })
  }

  async function exportSkill(skill: AgentSkillRow) {
    await withBusy(`skill-export-${skill.id}`, async () => {
      const response = await fetch(`/api/agent-skills?export=true&id=${encodeURIComponent(skill.id)}`)
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(payload.error ?? response.statusText)
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${skill.name}.agent-skill.json`
      document.body.appendChild(anchor)
      anchor.click()
      document.body.removeChild(anchor)
      URL.revokeObjectURL(url)
    })
  }

  async function handleImportSkills(files: FileList | null) {
    if (!files || files.length === 0) return
    await withBusy('skill-import', async () => {
      const file = files[0]
      const text = await file.text()
      let skillsJson: unknown
      try {
        skillsJson = JSON.parse(text)
      } catch {
        throw new Error('Invalid JSON file')
      }
      const response = await fetch('/api/agent-skills/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(skillsJson),
      })
      const payload = (await response.json().catch(() => ({}))) as { results?: Array<{ name: string; status: string }>; summary?: { created: number; skipped: number; overwritten: number }; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      const summary = payload.summary
      setNotice(`Import complete: ${summary?.created ?? 0} created, ${summary?.overwritten ?? 0} overwritten, ${summary?.skipped ?? 0} skipped`)
      await loadManagementData()
    })
  }

  function loadSkillIntoEditor(skill: AgentSkillRow) {
    setForms((current) => ({
      ...current,
      skillId: skill.id,
      skillName: skill.name,
      skillDescription: skill.description,
      skillContent: skill.content,
      skillAgentId: skill.agentId ?? '',
      skillKeywords: skill.triggerKeywords.join(', '),
      skillTags: skill.tags.join(', '),
    }))
  }

  async function handleMemorySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('memory-search', async () => {
      await loadManagementData({ projectId: forms.memoryProjectId, search: forms.memorySearch })
    })
  }

  async function archiveMemory(id: string) {
    await withBusy(`memory-${id}`, async () => {
      await deleteJson(`/api/project-memories?id=${encodeURIComponent(id)}`)
      await loadManagementData()
    })
  }

  async function handleSaveMemoryGovernance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const projectId = forms.activeProjectId.trim()
    if (!projectId) {
      setError('Select a project before updating memory governance')
      return
    }
    if (!forms.memoryGovernanceMemoryId.trim()) {
      setError('Select a memory before updating memory governance')
      return
    }

    await withBusy('memory-governance-save', async () => {
      const expiresAtText = forms.memoryGovernanceExpiresAt.trim()
      const expiresAt = expiresAtText ? Date.parse(expiresAtText) : null
      if (expiresAtText && Number.isNaN(expiresAt)) {
        throw new Error('Expires at must be a valid ISO date/time')
      }

      await postJson(`/api/projects/${encodeURIComponent(projectId)}/memory-governance`, {
        memoryId: forms.memoryGovernanceMemoryId.trim(),
        status: forms.memoryGovernanceStatus,
        reason: forms.memoryGovernanceReason.trim() || null,
        revokedBy: forms.memoryGovernanceRevokedBy.trim() || null,
        expiresAt,
      })
      await loadManagementData({ activeProjectId: projectId })
      setNotice('Memory governance saved')
    })
  }

  function loadMemoryGovernanceIntoEditor(item: ProjectMemoryGovernanceRow) {
    setForms((current) => ({
      ...current,
      memoryGovernanceMemoryId: item.memoryId,
      memoryGovernanceStatus: item.status,
      memoryGovernanceReason: item.reason ?? '',
      memoryGovernanceRevokedBy: item.revokedBy ?? '',
      memoryGovernanceExpiresAt: item.expiresAt ? new Date(item.expiresAt).toISOString().slice(0, 16) : '',
    }))
  }

  async function recoverDurableWorkflows() {
    const conversationId = activeProject?.primaryConversationId?.trim() ?? ''
    if (!conversationId) {
      setError('Select a project with a primary conversation to recover workflows')
      return
    }

    await withBusy(`workflow-recover-${conversationId}`, async () => {
      const response = await fetch(`/api/conversations/${encodeURIComponent(conversationId)}/workflow-state`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staleAfterMs: Number.parseInt(forms.workflowRecoveryStaleAfterMs, 10) || 5 * 60_000,
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as { summary?: { total: number; stale: number; recovered: number; failed: number }; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      if (!payload.summary) throw new Error('Workflow recovery response missing summary data')
      setNotice(`Recovered ${payload.summary.recovered}/${payload.summary.stale} stale workflows`)
      await loadManagementData({ activeProjectId: forms.activeProjectId.trim() })
    })
  }

  async function recoverSideEffect(effectId: string) {
    const conversationId = activeProject?.primaryConversationId?.trim() ?? ''
    if (!conversationId) {
      setError('Select a project with a primary conversation to compensate side effects')
      return
    }

    await withBusy(`side-effect-${effectId}`, async () => {
      const response = await fetch(`/api/conversations/${encodeURIComponent(conversationId)}/side-effects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          effectId,
          reason: forms.sideEffectRecoveryReason.trim() || 'manual recovery',
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as { sideEffect?: SideEffectLedgerEntryRow; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      if (!payload.sideEffect) throw new Error('Side effect compensation response missing side effect data')
      setNotice(`Compensated side effect ${payload.sideEffect.id}`)
      await loadManagementData({ activeProjectId: forms.activeProjectId.trim() })
    })
  }

  async function handlePrepareWorkflowMigration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const conversationId = activeProject?.primaryConversationId?.trim() ?? ''
    if (!conversationId) {
      setError('Select a project with a primary conversation before preparing workflow migration')
      return
    }
    if (!forms.workflowMigrationSourceRunId.trim() || !forms.workflowMigrationTargetWorkflowName.trim() || !forms.workflowMigrationReason.trim()) {
      setError('Source run, target workflow name, and reason are required')
      return
    }

    await withBusy('workflow-migration-prepare', async () => {
      const response = await fetch(`/api/conversations/${encodeURIComponent(conversationId)}/workflow-migrations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceRunId: forms.workflowMigrationSourceRunId.trim(),
          targetWorkflowName: forms.workflowMigrationTargetWorkflowName.trim(),
          targetRunId: forms.workflowMigrationTargetRunId.trim() || undefined,
          reason: forms.workflowMigrationReason.trim(),
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as { migration?: WorkflowMigrationRow; targetWorkflow?: DurableWorkflowInstanceRow | null; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      setNotice(payload.migration?.status === 'applied' ? 'Workflow migration applied' : 'Workflow migration prepared')
      await loadManagementData({ activeProjectId: forms.activeProjectId.trim() })
    })
  }

  async function handleCreateReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('review-create', async () => {
      await postJson('/api/review-cycles', {
        revieweeAgentId: forms.reviewAgentId.trim(),
        conversationId: forms.reviewConversationId.trim(),
        trigger: 'manual',
        reviewPrompt: forms.reviewPrompt.trim() || undefined,
      })
      setForms((current) => ({ ...current, reviewPrompt: '' }))
      await loadManagementData()
    })
  }

  async function runAction(url: string, label: string, body?: unknown) {
    await withBusy(label, async () => {
      await postJson(url, body ?? {})
      setNotice(`${label} submitted`)
      await loadManagementData()
    })
  }

  async function openReview(id: string) {
    await withBusy(`review-${id}`, async () => {
      const payload = await fetchJson<{ cycle: ReviewCycleRow }>(`/api/review-cycles/${id}`)
      setNotice(`Review ${payload.cycle.id}: ${payload.cycle.status}`)
    })
  }

  async function handleCreateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('project-create', async () => {
      const payload = await postJson('/api/projects', {
        name: forms.projectName.trim(),
        goal: forms.projectGoal.trim(),
        autonomyLevel: 1,
      }) as { project?: ProjectRow }
      const projectId = payload.project?.id ?? ''
      setForms((current) => ({ ...current, projectName: '', projectGoal: '', activeProjectId: projectId || current.activeProjectId }))
      await loadManagementData(projectId ? { activeProjectId: projectId } : undefined)
    })
  }

  async function selectProject(projectId: string) {
    setForms((current) => ({ ...current, activeProjectId: projectId }))
    await withBusy(`project-select-${projectId}`, async () => {
      await loadManagementData({ activeProjectId: projectId })
    })
  }

  async function handleCreateProjectTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const projectId = forms.activeProjectId.trim()
    if (!projectId) {
      setError('Select a project before creating tasks')
      return
    }
    const readinessBlocker = getTeamCharterReadinessBlocker()
    if (readinessBlocker) {
      setError(readinessBlocker)
      return
    }
    await withBusy('project-task-create', async () => {
      await postJson(`/api/projects/${encodeURIComponent(projectId)}/tasks`, {
        title: forms.taskTitle.trim(),
        dependsOnTaskIds: splitList(forms.taskDependsOn),
      })
      setForms((current) => ({ ...current, taskTitle: '', taskDependsOn: '' }))
      await loadManagementData()
    })
  }

  async function claimProjectTask() {
    const projectId = forms.activeProjectId.trim()
    if (!projectId) {
      setError('Select a project before claiming tasks')
      return
    }
    const readinessBlocker = getTeamCharterReadinessBlocker()
    if (readinessBlocker) {
      setError(readinessBlocker)
      return
    }
    await withBusy('project-task-claim', async () => {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/tasks/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leaseOwner: forms.taskLeaseOwner.trim() || 'operator' }),
      })
      if (response.status === 204) {
        setNotice('No ready project task')
      } else if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(payload.error ?? response.statusText)
      } else {
        setNotice('Task claimed')
      }
      await loadManagementData()
    })
  }

  async function completeProjectTask(task: ProjectTaskRow) {
    await withBusy(`project-task-complete-${task.id}`, async () => {
      await postJson(`/api/project-tasks/${encodeURIComponent(task.id)}/complete`, {
        expectedVersion: task.version,
      })
      await loadManagementData()
    })
  }

  async function handleCreateProjectApproval(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const projectId = forms.activeProjectId.trim()
    if (!projectId) {
      setError('Select a project before creating approvals')
      return
    }
    await withBusy('project-approval-create', async () => {
      let request: Record<string, unknown>
      try {
        request = JSON.parse(forms.approvalRequest) as Record<string, unknown>
      } catch {
        throw new Error('Approval request must be valid JSON')
      }
      await postJson(`/api/projects/${encodeURIComponent(projectId)}/approvals`, {
        riskLevel: forms.approvalRiskLevel,
        request,
      })
      await loadManagementData()
    })
  }

  async function resolveProjectApproval(approval: ProjectApprovalRow, status: 'APPROVED' | 'REJECTED') {
    await withBusy(`project-approval-${approval.id}`, async () => {
      await postJson(`/api/project-approvals/${encodeURIComponent(approval.id)}/resolve`, {
        expectedVersion: approval.version,
        status,
        resolvedBy: 'operator',
      })
      await loadManagementData()
    })
  }

  async function handleSaveTeamCharter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const projectId = forms.activeProjectId.trim()
    if (!projectId) {
      setError('Select a project before editing the team charter')
      return
    }

    await withBusy('team-charter-save', async () => {
      const body = {
        teamName: forms.teamCharterTeamName.trim(),
        mission: forms.teamCharterMission.trim(),
        outcomeContract: forms.teamCharterOutcomeContract.trim(),
        ownerId: forms.teamCharterOwnerId.trim(),
        authoritySummary: forms.teamCharterAuthoritySummary.trim(),
        exitCriteria: splitLines(forms.teamCharterExitCriteria),
        capabilityCoverage: teamCharterCapabilityRows
          .filter((row) => row.capability.trim())
          .map((row) => ({
            capability: row.capability.trim(),
            required: row.required,
            ownerAgentId: row.ownerAgentId.trim() || null,
            notes: row.notes.trim() || null,
          })),
      }

      const method = data.teamCharter ? 'PATCH' : 'POST'
      const payload = data.teamCharter
        ? { ...body, expectedVersion: data.teamCharter.version }
        : body

      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/team-charter`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const result = (await response.json().catch(() => ({}))) as { teamCharter?: TeamCharterRow; error?: string; code?: string }
      if (!response.ok) throw new Error(result.error ?? response.statusText)
      if (result.teamCharter) {
        syncTeamCharterForm(result.teamCharter)
      }
      await loadManagementData({ activeProjectId: projectId })
      setNotice(method === 'PATCH' ? 'Team charter updated' : 'Team charter created')
    })
  }

  async function handleRecordDecisionLedger(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const projectId = forms.activeProjectId.trim()
    if (!projectId) {
      setError('Select a project before recording decisions')
      return
    }

    await withBusy('decision-ledger-save', async () => {
      await postJson(`/api/projects/${encodeURIComponent(projectId)}/decision-ledger`, {
        title: forms.decisionLedgerTitle.trim(),
        category: forms.decisionLedgerCategory,
        authorityBoundary: forms.decisionLedgerAuthorityBoundary.trim(),
        ownerId: forms.decisionLedgerOwnerId.trim(),
        riskLevel: forms.decisionLedgerRiskLevel,
        evidence: splitLines(forms.decisionLedgerEvidence),
        rollbackPlan: forms.decisionLedgerRollbackPlan.trim(),
        escalationTier: Number.parseInt(forms.decisionLedgerEscalationTier, 10) || 1,
        decisionStatus: forms.decisionLedgerDecisionStatus,
        decisionReason: forms.decisionLedgerDecisionReason.trim() || null,
      })
      setForms((current) => ({
        ...current,
        decisionLedgerTitle: '',
        decisionLedgerAuthorityBoundary: '',
        decisionLedgerOwnerId: '',
        decisionLedgerEvidence: '',
        decisionLedgerRollbackPlan: '',
        decisionLedgerEscalationTier: '1',
        decisionLedgerDecisionReason: '',
      }))
      await loadManagementData({ activeProjectId: projectId })
      setNotice('Decision ledger entry recorded')
    })
  }

  async function updateDecisionLedgerEntry(entry: DecisionLedgerEntryRow, decisionStatus: 'APPROVED' | 'DELEGATED' | 'ESCALATED') {
    const projectId = forms.activeProjectId.trim()
    if (!projectId) {
      setError('Select a project before updating decision entries')
      return
    }

    await withBusy(`decision-ledger-update-${entry.id}`, async () => {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/decision-ledger`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: entry.id,
          expectedVersion: entry.version,
          decisionStatus,
          decisionReason: decisionStatus === 'ESCALATED' ? entry.decisionReason ?? 'Escalated by operator' : entry.decisionReason ?? null,
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as { entry?: DecisionLedgerEntryRow; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      await loadManagementData({ activeProjectId: projectId })
      setNotice(`Decision ${decisionStatus.toLowerCase()}`)
    })
  }

  async function handleSaveWorkIntake(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const projectId = forms.activeProjectId.trim()
    if (!projectId) {
      setError('Select a project before recording work intake')
      return
    }

    await withBusy('work-intake-save', async () => {
      await postJson(`/api/projects/${encodeURIComponent(projectId)}/work-intake`, {
        title: forms.workIntakeTitle.trim(),
        description: forms.workIntakeDescription.trim() || null,
        sourceType: forms.workIntakeSourceType,
        priority: forms.workIntakePriority,
        cadence: forms.workIntakeCadence,
        ownerId: forms.workIntakeOwnerId.trim() || undefined,
        notes: forms.workIntakeNotes.trim() || null,
      })
      setForms((current) => ({
        ...current,
        workIntakeTitle: '',
        workIntakeDescription: '',
        workIntakeSourceType: 'idea',
        workIntakePriority: 'P2',
        workIntakeCadence: 'ad-hoc',
        workIntakeOwnerId: '',
        workIntakeNotes: '',
      }))
      await loadManagementData({ activeProjectId: projectId })
      setNotice('Work intake item created')
    })
  }

  async function updateWorkIntakeItem(item: WorkIntakeItemRow, patch: Partial<Pick<WorkIntakeItemRow, 'title' | 'description' | 'sourceType' | 'priority' | 'cadence' | 'status' | 'ownerId' | 'notes'>>) {
    const projectId = forms.activeProjectId.trim()
    if (!projectId) {
      setError('Select a project before updating work intake items')
      return
    }

    await withBusy(`work-intake-${item.id}`, async () => {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/work-intake`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          expectedVersion: item.version,
          ...patch,
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as { item?: WorkIntakeItemRow; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      await loadManagementData({ activeProjectId: projectId })
      setNotice(`Work intake ${patch.status ? patch.status.toLowerCase() : 'updated'}`)
    })
  }

  async function handleSaveStaffing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const projectId = forms.activeProjectId.trim()
    if (!projectId) {
      setError('Select a project before recording staffing')
      return
    }

    await withBusy('staffing-save', async () => {
      await postJson(`/api/projects/${encodeURIComponent(projectId)}/staffing`, {
        roleName: forms.staffingRoleName.trim(),
        assigneeId: forms.staffingAssigneeId.trim(),
        backupAssigneeId: forms.staffingBackupAssigneeId.trim() || null,
        capacityPercent: Number.parseInt(forms.staffingCapacityPercent, 10) || 100,
        handoverSummary: forms.staffingHandoverSummary.trim() || null,
        dependencyTeam: forms.staffingDependencyTeam.trim() || null,
        dependencyContract: forms.staffingDependencyContract.trim() || null,
        status: forms.staffingStatus,
      })
      setForms((current) => ({
        ...current,
        staffingRoleName: '',
        staffingAssigneeId: '',
        staffingBackupAssigneeId: '',
        staffingCapacityPercent: '100',
        staffingHandoverSummary: '',
        staffingDependencyTeam: '',
        staffingDependencyContract: '',
        staffingStatus: 'OPEN',
      }))
      await loadManagementData({ activeProjectId: projectId })
      setNotice('Staffing assignment recorded')
    })
  }

  async function updateStaffingAssignment(assignment: StaffingAssignmentRow, patch: Partial<Pick<StaffingAssignmentRow, 'roleName' | 'assigneeId' | 'backupAssigneeId' | 'capacityPercent' | 'handoverSummary' | 'dependencyTeam' | 'dependencyContract' | 'status'>>) {
    const projectId = forms.activeProjectId.trim()
    if (!projectId) {
      setError('Select a project before updating staffing')
      return
    }

    await withBusy(`staffing-${assignment.id}`, async () => {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/staffing`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: assignment.id,
          expectedVersion: assignment.version,
          ...patch,
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as { assignment?: StaffingAssignmentRow; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      await loadManagementData({ activeProjectId: projectId })
      setNotice(`Staffing ${patch.status ? patch.status.toLowerCase() : 'updated'}`)
    })
  }

  function updateTeamCharterCapabilityRow(index: number, key: keyof CapabilityRowDraft, value: string | boolean) {
    setTeamCharterCapabilityRows((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index
          ? {
              ...row,
              [key]: value,
            }
          : row,
      ),
    )
  }

  function addTeamCharterCapabilityRow() {
    setTeamCharterCapabilityRows((current) => [...current, { capability: '', required: true, ownerAgentId: '', notes: '' }])
  }

  function removeTeamCharterCapabilityRow(index: number) {
    setTeamCharterCapabilityRows((current) => {
      if (current.length <= 1) {
        return [{ capability: '', required: true, ownerAgentId: '', notes: '' }]
      }
      return current.filter((_, rowIndex) => rowIndex !== index)
    })
  }

  async function runEnterpriseAcceptance() {
    const projectId = forms.activeProjectId.trim()
    if (!projectId) {
      setNotice('Select a PAAC project first')
      return
    }
    const readinessBlocker = getTeamCharterReadinessBlocker()
    if (readinessBlocker) {
      setError(readinessBlocker)
      return
    }
    if (decisionLedgerBlocked) {
      setError('Decision ledger is blocking enterprise acceptance until the ledger is ready')
      return
    }
    if (criticalAuthorityExceptions.length > 0) {
      setError(criticalAuthorityExceptions[0]?.reason ?? 'Authority exception is blocking enterprise acceptance')
      return
    }

    await withBusy(`project-acceptance-${projectId}`, async () => {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/enterprise-acceptance?profile=enterprise`)
      const payload = (await response.json().catch(() => ({}))) as { run?: PaacEnterpriseAcceptanceRun; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      if (!payload.run) throw new Error('Enterprise acceptance response missing run data')
      setAcceptanceRun(payload.run)
      setNotice(payload.run.summary)
    })
  }

  async function runDeliveryDossier() {
    const projectId = forms.activeProjectId.trim()
    if (!projectId) {
      setNotice('Select a PAAC project first')
      return
    }
    const readinessBlocker = getTeamCharterReadinessBlocker()
    if (readinessBlocker) {
      setError(readinessBlocker)
      return
    }
    if (decisionLedgerBlocked) {
      setError('Decision ledger is blocking delivery dossier until the ledger is ready')
      return
    }
    if (criticalAuthorityExceptions.length > 0) {
      setError(criticalAuthorityExceptions[0]?.reason ?? 'Authority exception is blocking delivery dossier')
      return
    }

    await withBusy(`project-dossier-${projectId}`, async () => {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/delivery-dossier?profile=enterprise&releaseId=v6.1`)
      const payload = (await response.json().catch(() => ({}))) as { run?: PaacDeliveryDossierRun; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      if (!payload.run) throw new Error('Delivery dossier response missing run data')
      setDeliveryDossierRun(payload.run)
      setNotice(payload.run.summary)
    })
  }

  function validateProfileConfig() {
    const active = data.profiles.find((profile) => profile.isActive)
    setNotice(active ? `Active profile selected: ${active.name}` : 'No active profile selected')
  }

  function getTeamCharterReadinessBlocker() {
    if (!forms.activeProjectId.trim()) return 'Select a project to evaluate team charter readiness'
    if (!data.teamCharterReadiness) return 'Team charter readiness not loaded'
    if (data.teamCharterReadiness.status === 'READY') return null
    return data.teamCharterReadiness.reason ?? 'Team charter is blocked'
  }

  return (
    <Suspense fallback={null}>
      <ManagementOAuthStatus setNotice={setNotice} setError={setError} />
      <OpsFrame>
      <main ref={pageRef} className="h-screen overflow-y-auto bg-transparent">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-3 py-3 sm:gap-5 sm:px-6 lg:px-8 2xl:max-w-screen-2xl">
        <div ref={heroRef} data-ops-reveal className="space-y-4">
          <ConsolePageShell
            eyebrow="Operations canvas"
            title="AgentHub 2.0 Management"
            description="Automation, profiles, notifications, reviews, memory, skills, and instances unified into one control room."
            metrics={[
              { label: 'Enabled automations', value: String(enabledCronJobs), detail: `${data.cronJobs.length} total jobs` },
              { label: 'Active profiles', value: String(activeProfiles), detail: `${data.profiles.length} total profiles` },
              { label: 'Enabled channels', value: String(enabledChannels), detail: `${data.notificationChannels.length} total channels` },
              { label: 'Open reviews', value: String(openReviewCycles), detail: `${data.reviewCycles.length} total cycles` },
            ]}
            actions={[
              { href: '/', label: 'Back to AgentHub' },
              { href: '/console', label: 'Open console' },
              { href: '/management/paac', label: 'PAAC control page' },
            ]}
            jumpLinks={[
              { href: '#command-center', label: 'Command Center' },
              { href: '#project-workspace', label: 'Project Workspace' },
              { href: '#projects-surface', label: 'Projects' },
              { href: '#activity-surface', label: 'Activity' },
            ]}
            chips={['Control-room clarity', 'Workspace-first decisions', 'Evidence-aware operations']}
            note="Keep the management console compact, readable, and fast to scan. This pass aligns the operational shell with the refreshed workspace language from the main UI."
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <div data-management-hero-card className="surface-panel-soft rounded-2xl px-4 py-3">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Project focus</div>
                <div className="mt-1 text-sm font-medium">{activeProject ? activeProject.name : 'No active project'}</div>
                <div className="mt-1 text-xs leading-5 text-muted-foreground">{projectScorecard ? projectScorecard.health.overall : 'No scorecard yet'}</div>
              </div>
              <div data-management-hero-card className="surface-panel-soft rounded-2xl px-4 py-3">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Decision pace</div>
                <div className="mt-1 text-sm font-medium">{openReviewCycles} open reviews</div>
                <div className="mt-1 text-xs leading-5 text-muted-foreground">{pendingApprovals} approvals waiting</div>
              </div>
              <div data-management-hero-card className="surface-panel-soft rounded-2xl px-4 py-3">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Operational load</div>
                <div className="mt-1 text-sm font-medium">{blockedTasks} blocked tasks</div>
                <div className="mt-1 text-xs leading-5 text-muted-foreground">{enabledCronJobs} automations live</div>
              </div>
            </div>
          </ConsolePageShell>
        </div>

        {error ? <Banner tone="error">{error}</Banner> : null}
        {notice ? <Banner tone="info">{notice}</Banner> : null}

        <section data-management-surface className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
          <Panel id="command-center" icon={<Boxes className="size-4 text-muted-foreground" />} title="Command Center" description="A single screen for project health, pending approvals, blocked work, and budget pressure.">
            <div className="surface-panel-soft grid gap-3 rounded-[22px] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-medium">{activeProject ? activeProject.name : 'No active project'}</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {activeProject ? activeProject.goal : 'Select a project to see its scorecard and latest operational state.'}
                  </div>
                </div>
                <div className={`rounded-full px-2 py-1 text-xs font-medium ${projectScorecard?.health.overall === 'READY' ? 'border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'border border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300'}`}>
                  {projectScorecard ? projectScorecard.health.overall : 'UNKNOWN'}
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-4">
                <Metric label="Open approvals" value={pendingApprovals} total={data.projectApprovals.length} />
                <Metric label="Blocked tasks" value={blockedTasks} total={data.projectTasks.length} />
                <Metric label="Open reviews" value={openReviewCycles} total={data.reviewCycles.length} />
                <Metric label="Learning items" value={projectScorecard?.learning.memories ?? 0} total={projectScorecard?.learning.retros ?? 0} />
              </div>
              {projectScorecard ? (
                <div className="grid gap-2 md:grid-cols-3">
                  <div className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                    <div className="font-medium text-foreground">Health</div>
                    <div className="mt-1">Work intake: {projectScorecard.health.workIntake}</div>
                    <div className="mt-1">Staffing: {projectScorecard.health.staffing}</div>
                    <div className="mt-1">Team charter: {projectScorecard.health.teamCharter}</div>
                    <div className="mt-1">Decision ledger: {projectScorecard.health.decisionLedger}</div>
                  </div>
                  <div className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                    <div className="font-medium text-foreground">Budget</div>
                    <div className="mt-1">Budget tokens: {projectScorecard.finance.budgetTokens ?? 'n/a'}</div>
                    <div className="mt-1">Budget cost: {projectScorecard.finance.budgetCostMicros ?? 'n/a'}</div>
                    <div className="mt-1">Token utilization: {projectScorecard.finance.tokenUtilizationPercent ?? 'n/a'}%</div>
                    <div className="mt-1">Cost utilization: {projectScorecard.finance.costUtilizationPercent ?? 'n/a'}%</div>
                  </div>
                  <div className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                    <div className="font-medium text-foreground">Learning</div>
                    <div className="mt-1">Lessons: {projectScorecard.learning.lessons}</div>
                    <div className="mt-1">Conventions: {projectScorecard.learning.conventions}</div>
                    <div className="mt-1">Retros: {projectScorecard.learning.retros}</div>
                    <div className="mt-1">Stop loss: {projectScorecard.finance.stopLossTriggered ? 'triggered' : 'clear'}</div>
                  </div>
                </div>
              ) : null}
              <div className="surface-panel-soft rounded-[18px] px-3 py-2 text-xs leading-5 text-muted-foreground shadow-sm">
                Command Center 把 project scorecard、审批、任务和预算放在同一屏，方便先看健康再下钻到具体工作区。
              </div>
            </div>
          </Panel>
          <Panel id="project-workspace" icon={<FolderKanban className="size-4 text-muted-foreground" />} title="Project Workspace" description="Pick the active project and start into work intake, approvals, tasks, and events.">
            <div className="surface-panel-soft grid gap-3 rounded-[22px] p-4">
              <div className="text-sm font-medium">{activeProject ? activeProject.name : 'No project selected'}</div>
              <div className="text-xs text-muted-foreground">
                {activeProject ? activeProject.goal : 'Select a project below to drive the workspace.'}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="surface-panel-soft rounded-[18px] px-3 py-2 text-xs text-muted-foreground shadow-sm">
                  <div className="font-medium text-foreground">Current project</div>
                  <div className="mt-1">{activeProject ? activeProject.status : 'n/a'}</div>
                </div>
                <div className="surface-panel-soft rounded-[18px] px-3 py-2 text-xs text-muted-foreground shadow-sm">
                  <div className="font-medium text-foreground">Project version</div>
                  <div className="mt-1">{activeProject ? `v${activeProject.version}` : 'n/a'}</div>
                </div>
              </div>
              <div className="surface-panel-soft rounded-[18px] px-3 py-2 text-xs leading-5 text-muted-foreground shadow-sm">
                Workspace actions live below. The top-of-page Command Center is the decision surface; this area is the execution surface.
              </div>
            </div>
          </Panel>
        </section>

        <section id="activity-surface" className="grid gap-4 xl:grid-cols-3">
          <Panel icon={<ClipboardCheck className="size-4 text-muted-foreground" />} title="PAAC baseline control" description="Run acceptance, delivery dossier, and keep the baseline evidence close to the operator workflow.">
            <div className="surface-panel-soft grid gap-2 rounded-[22px] p-4">
              <div className="text-sm font-medium">{activeProject ? activeProject.name : 'No project selected'}</div>
              <div className="text-xs text-muted-foreground">
                {activeProject ? activeProject.goal : 'Select a project in Projects to run acceptance or delivery dossier.'}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => void runEnterpriseAcceptance()} disabled={busy?.startsWith('project-acceptance-')}>
                  {busy?.startsWith('project-acceptance-') ? <Loader2 className="size-3.5 animate-spin" /> : <ClipboardCheck className="size-3.5" />}
                  Acceptance
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => void runDeliveryDossier()} disabled={busy?.startsWith('project-dossier-')}>
                  {busy?.startsWith('project-dossier-') ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                  Delivery dossier
                </Button>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="surface-panel-soft rounded-[18px] px-3 py-2 shadow-sm">
                  <div className="text-[11px] text-muted-foreground">Acceptance</div>
                  <div className="mt-1 text-sm font-medium">{acceptanceRun ? (acceptanceRun.passed ? 'Passed' : 'Blocked') : 'Not run'}</div>
                </div>
                <div className="surface-panel-soft rounded-[18px] px-3 py-2 shadow-sm">
                  <div className="text-[11px] text-muted-foreground">Delivery dossier</div>
                  <div className="mt-1 text-sm font-medium">{deliveryDossierRun ? (deliveryDossierRun.passed ? 'Passed' : 'Blocked') : 'Not run'}</div>
                </div>
                <div className="surface-panel-soft rounded-[18px] px-3 py-2 shadow-sm">
                  <div className="text-[11px] text-muted-foreground">Runtime providers</div>
                  <div className="mt-1 text-sm font-medium">{data.runtimeProviders.length}</div>
                </div>
              </div>
            </div>
          </Panel>

          <Panel icon={<Boxes className="size-4 text-muted-foreground" />} title="PAAC evidence map" description="The control console keeps the operator on a single starting point.">
            <ItemList
              empty="No evidence docs."
              items={[
                { id: 'paac-control-console', title: 'PAAC control console', meta: 'page', detail: 'Management / PAAC entrypoint' },
                { id: 'paac-diff-ledger', title: 'PAAC diff ledger', meta: 'docs', detail: 'PAAC-115..166 task ledger' },
                { id: 'paac-boundary-lock', title: 'PAAC boundary lock', meta: 'docs', detail: 'Scope, non-goals, and freeze rules' },
                { id: 'paac-control-evidence', title: 'PAAC control evidence', meta: 'docs', detail: 'Evidence hub and operator notes' },
              ]}
            />
          </Panel>

          <Panel icon={<Download className="size-4 text-muted-foreground" />} title="PAAC dossiers" description="The delivery dossier and freeze baseline are ready to run from management.">
            <ItemList
              empty="No dossier runs yet."
              items={[
                ...(acceptanceRun
                  ? [
                      {
                        id: acceptanceRun.id,
                        title: acceptanceRun.projectName,
                        meta: acceptanceRun.passed ? 'acceptance passed' : 'acceptance blocked',
                        detail: acceptanceRun.summary,
                      },
                    ]
                  : []),
                ...(deliveryDossierRun
                  ? [
                      {
                        id: deliveryDossierRun.id,
                        title: deliveryDossierRun.projectName,
                        meta: deliveryDossierRun.passed ? 'dossier passed' : 'dossier blocked',
                        detail: deliveryDossierRun.summary,
                      },
                    ]
                  : []),
              ]}
            />
          </Panel>
        </section>

        {loading ? (
          <PageLoadState
            eyebrow="Loading surfaces"
            title="Preparing projects, approvals, and runtime views"
            description="Hydrating the management canvas so the first usable frame already looks like a finished product."
            metrics={[
              { label: 'Projects', value: 'Syncing', detail: 'Workspace and intake are loading.' },
              { label: 'Approvals', value: 'Syncing', detail: 'Decision paths are being resolved.' },
              { label: 'Runtime', value: 'Syncing', detail: 'Instances and bindings are warming up.' },
              { label: 'Evidence', value: 'Syncing', detail: 'Dossiers and ledgers are indexing.' },
            ]}
          >
            <div className="grid gap-3 xl:grid-cols-[1.05fr_0.95fr]">
              <div className="rounded-[24px] border border-border/70 bg-background/80 p-4">
                <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin" />
                  Workspace lanes
                </div>
                <div className="mt-4 space-y-3">
                  <div className="h-4 w-3/4 rounded-full bg-gradient-to-r from-muted/40 via-muted/70 to-muted/40 animate-pulse" />
                  <div className="h-4 w-2/3 rounded-full bg-gradient-to-r from-muted/40 via-muted/70 to-muted/40 animate-pulse [animation-delay:120ms]" />
                  <div className="h-4 w-5/6 rounded-full bg-gradient-to-r from-muted/40 via-muted/70 to-muted/40 animate-pulse [animation-delay:240ms]" />
                  <div className="grid gap-3 pt-2 sm:grid-cols-2">
                    <div className="h-20 rounded-2xl border border-border/70 bg-background/70" />
                    <div className="h-20 rounded-2xl border border-border/70 bg-background/70" />
                  </div>
                </div>
              </div>
              <div className="rounded-[24px] border border-border/70 bg-background/80 p-4">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Decision surface</div>
                <div className="mt-4 space-y-3">
                  <div className="h-24 rounded-2xl border border-border/70 bg-background/70" />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="h-16 rounded-2xl border border-border/70 bg-background/70" />
                    <div className="h-16 rounded-2xl border border-border/70 bg-background/70" />
                  </div>
                  <div className="h-10 rounded-2xl border border-border/70 bg-background/70" />
                </div>
              </div>
            </div>
          </PageLoadState>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
          <Panel id="projects-surface" icon={<FolderKanban className="size-4 text-muted-foreground" />} title="Projects" description="Create PAAC projects, manage task leases, approvals, and event history.">
              <form onSubmit={(event) => void handleCreateProject(event)} className="surface-panel-soft grid gap-2 rounded-[22px] p-4">
                <div className="grid gap-2 md:grid-cols-2">
                  <TextField label="Project name" value={forms.projectName} onChange={(value) => updateForm('projectName', value)} required />
                  <TextField label="Project goal" value={forms.projectGoal} onChange={(value) => updateForm('projectGoal', value)} required />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" size="sm" className="w-fit" disabled={busy === 'project-create'}>
                    {busy === 'project-create' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                    Create project
                  </Button>
                  <Button type="button" size="sm" variant="outline" className="w-fit" onClick={() => window.location.assign('/projects/new')}>
                    <Sparkles className="size-3.5" />
                    Open wizard
                  </Button>
                  <Button type="button" size="sm" variant="outline" className="w-fit" onClick={() => window.location.assign('/projects')}>
                    <FolderKanban className="size-3.5" />
                    Open index
                  </Button>
                </div>
              </form>
              <ItemList
                empty="No PAAC projects recorded."
                items={data.projects.map((project) => ({
                  id: project.id,
                  title: project.name,
                  meta: `${project.status} · v${project.version}`,
                  detail: project.goal,
                  actionLabel: project.id === forms.activeProjectId ? 'Selected' : 'Select project',
                  onAction: () => void selectProject(project.id),
                }))}
              />
              <div className="surface-panel-soft rounded-[22px] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium">Team charter</div>
                    <div className="text-xs text-muted-foreground">
                      {forms.activeProjectId
                        ? teamCharterReadiness
                          ? teamCharterReadiness.reason ?? 'Readiness OK'
                          : 'Readiness not loaded'
                        : 'Select a project to edit its charter and readiness gate.'}
                    </div>
                  </div>
                  <div className={`rounded-full px-2 py-1 text-xs font-medium ${teamCharterReady ? 'bg-emerald-500/10 text-emerald-700' : 'bg-amber-500/10 text-amber-700'}`}>
                    {teamCharterReadiness ? teamCharterReadiness.status : 'UNKNOWN'}
                  </div>
                </div>
                {teamCharterReadiness ? (
                  <div className="mt-2 space-y-2">
                    <div className="grid gap-2 text-xs text-muted-foreground md:grid-cols-4">
                      <div>Required capabilities: {teamCharterReadiness.coverageSummary.required}</div>
                      <div>Satisfied capabilities: {teamCharterReadiness.coverageSummary.satisfied}</div>
                      <div>Optional capabilities: {teamCharterReadiness.coverageSummary.optional}</div>
                      <div>Unassigned capabilities: {teamCharterReadiness.coverageSummary.unassigned}</div>
                    </div>
                    <div className="surface-panel-soft rounded-[18px] border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-xs text-foreground shadow-sm">
                      <div className="font-medium">Launch next step</div>
                      <div className="mt-1 text-muted-foreground">{teamCharterReadiness.nextStep}</div>
                    </div>
                    <div className="surface-panel-soft rounded-[18px] px-3 py-2 shadow-sm">
                      <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Blockers</div>
                      {teamCharterReadiness.blockers.length > 0 ? (
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                          {teamCharterReadiness.blockers.map((blocker) => (
                            <li key={blocker}>{blocker}</li>
                          ))}
                        </ul>
                      ) : (
                        <div className="mt-2 text-xs text-emerald-700">No blockers. The charter is launch-ready.</div>
                      )}
                    </div>
                  </div>
                ) : null}
                {data.teamDomainSummary ? (
                    <div className="mt-3 surface-panel-soft rounded-[18px] p-3 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Team domain</div>
                        <div className="text-sm font-medium">Outcome contract, authority, and launch gates</div>
                      </div>
                      <div className={`rounded-full px-2 py-1 text-xs font-medium ${data.teamDomainSummary.status === 'READY' ? 'bg-emerald-500/10 text-emerald-700' : 'bg-amber-500/10 text-amber-700'}`}>
                        {data.teamDomainSummary.status}
                      </div>
                    </div>
                    <div className="mt-2 grid gap-2 text-xs text-muted-foreground md:grid-cols-3">
                      <div>Outcome contract: {data.teamDomainSummary.teamCharter?.outcomeContract ?? 'n/a'}</div>
                      <div>Exit criteria: {data.teamDomainSummary.teamCharter?.exitCriteria.length ?? 0}</div>
                      <div>Coverage rows: {data.teamDomainSummary.capabilityCoverage.length}</div>
                    </div>
                    <div className="mt-2 surface-panel-soft rounded-[18px] px-3 py-2 text-xs text-foreground shadow-sm">
                      <div className="font-medium">Launch next step</div>
                      <div className="mt-1 text-muted-foreground">{data.teamDomainSummary.nextStep}</div>
                    </div>
                    <div className="mt-2 surface-panel-soft rounded-[18px] px-3 py-2 shadow-sm">
                      <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Startup strategy</div>
                      {data.teamDomainSummary.startupStrategy.length > 0 ? (
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                          {data.teamDomainSummary.startupStrategy.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ul>
                      ) : (
                        <div className="mt-2 text-xs text-emerald-700">Startup strategy is ready.</div>
                      )}
                    </div>
                    {data.teamDomainSummary.gates.length > 0 ? (
                      <div className="mt-2 grid gap-2 md:grid-cols-3">
                        {data.teamDomainSummary.gates.map((gate) => (
                          <div key={gate.key} className="surface-panel-soft rounded-[18px] px-3 py-2 text-xs shadow-sm">
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-medium">{gate.title}</div>
                              <div className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${gate.status === 'READY' ? 'bg-emerald-500/10 text-emerald-700' : 'bg-amber-500/10 text-amber-700'}`}>
                                {gate.status}
                              </div>
                            </div>
                            <div className="mt-1 text-muted-foreground">{gate.reason ?? gate.nextStep}</div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
                <form onSubmit={(event) => void handleSaveTeamCharter(event)} className="mt-3 grid gap-2">
                  <div className="grid gap-2 md:grid-cols-2">
                    <TextField label="Team name" value={forms.teamCharterTeamName} onChange={(value) => updateForm('teamCharterTeamName', value)} required />
                    <TextField label="Owner ID" value={forms.teamCharterOwnerId} onChange={(value) => updateForm('teamCharterOwnerId', value)} required />
                  </div>
                  <TextField label="Mission" value={forms.teamCharterMission} onChange={(value) => updateForm('teamCharterMission', value)} required />
                  <TextAreaField label="Outcome contract" value={forms.teamCharterOutcomeContract} onChange={(value) => updateForm('teamCharterOutcomeContract', value)} required />
                  <TextAreaField label="Authority summary" value={forms.teamCharterAuthoritySummary} onChange={(value) => updateForm('teamCharterAuthoritySummary', value)} required />
                  <TextAreaField label="Exit criteria (one per line)" value={forms.teamCharterExitCriteria} onChange={(value) => updateForm('teamCharterExitCriteria', value)} />
                  <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Capability coverage</div>
                        <div className="text-xs text-muted-foreground">Mark required capabilities, assign owners, and add notes per row.</div>
                      </div>
                      <Button type="button" variant="outline" size="sm" onClick={addTeamCharterCapabilityRow}>
                        <Plus className="size-3.5" />
                        Add capability
                      </Button>
                    </div>
                    <div className="mt-3 space-y-2">
                      {teamCharterCapabilityRows.map((row, index) => (
                        <div key={`${row.capability || 'cap'}-${index}`} className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm md:grid-cols-[1.6fr_0.7fr_1fr_1fr_auto]">
                          <TextField
                            label="Capability"
                            value={row.capability}
                            onChange={(value) => updateTeamCharterCapabilityRow(index, 'capability', value)}
                            placeholder="planning"
                            required
                          />
                          <label className="grid gap-1 text-xs font-medium">
                            Required
                            <select
                              value={row.required ? 'yes' : 'no'}
                              onChange={(event) => updateTeamCharterCapabilityRow(index, 'required', event.currentTarget.value === 'yes')}
                              className="control-field-sm"
                            >
                              <option value="yes">yes</option>
                              <option value="no">no</option>
                            </select>
                          </label>
                          <TextField
                            label="Owner agent ID"
                            value={row.ownerAgentId}
                            onChange={(value) => updateTeamCharterCapabilityRow(index, 'ownerAgentId', value)}
                            placeholder="ag_pm"
                          />
                          <TextField
                            label="Notes"
                            value={row.notes}
                            onChange={(value) => updateTeamCharterCapabilityRow(index, 'notes', value)}
                            placeholder="handoff and staffing"
                          />
                          <div className="flex items-end">
                            <Button type="button" variant="outline" size="sm" onClick={() => removeTeamCharterCapabilityRow(index)}>
                              <Trash2 className="size-3.5" />
                              Remove
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" size="sm" className="w-fit" disabled={busy === 'team-charter-save' || !forms.activeProjectId.trim()}>
                      {busy === 'team-charter-save' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                      {data.teamCharter ? 'Update team charter' : 'Create team charter'}
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => syncTeamCharterForm(data.teamCharter)} disabled={!forms.activeProjectId.trim()}>
                      Reset form
                    </Button>
                  </div>
                </form>
              </div>
              <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium">Decision ledger</div>
                    <div className="text-xs text-muted-foreground">
                      {forms.activeProjectId
                        ? decisionLedgerReadiness
                          ? decisionLedgerReadiness.reason ?? 'Decision ledger ready'
                          : 'Decision ledger readiness not loaded'
                        : 'Select a project to record authority boundaries and decisions.'}
                    </div>
                  </div>
                  <div className={`rounded-full px-2 py-1 text-xs font-medium ${decisionLedgerReady ? 'bg-emerald-500/10 text-emerald-700' : 'bg-amber-500/10 text-amber-700'}`}>
                    {decisionLedgerReadiness ? decisionLedgerReadiness.status : 'UNKNOWN'}
                  </div>
                </div>
                {decisionLedgerReadiness ? (
                  <div className="mt-2 grid gap-2 text-xs text-muted-foreground md:grid-cols-3">
                    <div>Total entries: {decisionLedgerReadiness.totalEntries}</div>
                    <div>High-risk entries: {decisionLedgerReadiness.highRiskEntries}</div>
                    <div>Evidence gaps: {decisionLedgerReadiness.missingEvidenceEntries}</div>
                  </div>
                ) : null}
                <form onSubmit={(event) => void handleRecordDecisionLedger(event)} className="mt-3 grid gap-2">
                  <div className="grid gap-2 md:grid-cols-2">
                    <TextField label="Decision title" value={forms.decisionLedgerTitle} onChange={(value) => updateForm('decisionLedgerTitle', value)} placeholder="Release scope approval" required />
                    <TextField label="Owner ID" value={forms.decisionLedgerOwnerId} onChange={(value) => updateForm('decisionLedgerOwnerId', value)} placeholder="owner-1" required />
                  </div>
                  <div className="grid gap-2 md:grid-cols-3">
                    <label className="grid gap-1 text-xs font-medium">
                      Category
                      <select value={forms.decisionLedgerCategory} onChange={(event) => updateForm('decisionLedgerCategory', event.currentTarget.value as ManagementForms['decisionLedgerCategory'])} className="control-field">
                        <option value="release">release</option>
                        <option value="scope">scope</option>
                        <option value="staffing">staffing</option>
                        <option value="risk">risk</option>
                        <option value="escalation">escalation</option>
                        <option value="architecture">architecture</option>
                        <option value="ops">ops</option>
                      </select>
                    </label>
                    <label className="grid gap-1 text-xs font-medium">
                      Risk
                      <select value={forms.decisionLedgerRiskLevel} onChange={(event) => updateForm('decisionLedgerRiskLevel', event.currentTarget.value as ManagementForms['decisionLedgerRiskLevel'])} className="control-field">
                        <option value="low">low</option>
                        <option value="medium">medium</option>
                        <option value="high">high</option>
                      </select>
                    </label>
                    <label className="grid gap-1 text-xs font-medium">
                      Status
                      <select value={forms.decisionLedgerDecisionStatus} onChange={(event) => updateForm('decisionLedgerDecisionStatus', event.currentTarget.value as ManagementForms['decisionLedgerDecisionStatus'])} className="control-field">
                        <option value="PROPOSED">PROPOSED</option>
                        <option value="APPROVED">APPROVED</option>
                        <option value="DELEGATED">DELEGATED</option>
                        <option value="ESCALATED">ESCALATED</option>
                      </select>
                    </label>
                  </div>
                  <TextAreaField label="Authority boundary" value={forms.decisionLedgerAuthorityBoundary} onChange={(value) => updateForm('decisionLedgerAuthorityBoundary', value)} required />
                  <TextAreaField label="Evidence (one per line)" value={forms.decisionLedgerEvidence} onChange={(value) => updateForm('decisionLedgerEvidence', value)} />
                  <TextAreaField label="Rollback plan" value={forms.decisionLedgerRollbackPlan} onChange={(value) => updateForm('decisionLedgerRollbackPlan', value)} required />
                  <div className="grid gap-2 md:grid-cols-2">
                    <TextField label="Escalation tier" value={forms.decisionLedgerEscalationTier} onChange={(value) => updateForm('decisionLedgerEscalationTier', value)} placeholder="1" />
                    <TextField label="Decision reason" value={forms.decisionLedgerDecisionReason} onChange={(value) => updateForm('decisionLedgerDecisionReason', value)} placeholder="Why this decision was recorded" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" size="sm" className="w-fit" disabled={busy === 'decision-ledger-save' || !forms.activeProjectId.trim()}>
                      {busy === 'decision-ledger-save' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                      Record decision
                    </Button>
                  </div>
                </form>
                <ItemList
                  empty={forms.activeProjectId ? 'No decision ledger entries yet.' : 'Select a project to load decision ledger entries.'}
                  items={data.decisionLedgerEntries.map((entry) => ({
                    id: entry.id,
                    title: entry.title,
                    meta: `${entry.category} · ${entry.riskLevel} · ${entry.decisionStatus}`,
                    detail: [
                      `owner ${entry.ownerId}`,
                      `boundary ${entry.authorityBoundary}`,
                      entry.rollbackPlan ? `rollback ${entry.rollbackPlan}` : null,
                      entry.evidence.length > 0 ? `evidence ${entry.evidence.join(' | ')}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · '),
                    actionLabel: entry.decisionStatus === 'PROPOSED' ? 'Approve' : undefined,
                    onAction: entry.decisionStatus === 'PROPOSED' ? () => void updateDecisionLedgerEntry(entry, 'APPROVED') : undefined,
                    secondaryActionLabel: entry.decisionStatus !== 'DELEGATED' ? 'Delegate' : undefined,
                    onSecondaryAction: entry.decisionStatus !== 'DELEGATED' ? () => void updateDecisionLedgerEntry(entry, 'DELEGATED') : undefined,
                    tertiaryActionLabel: entry.decisionStatus === 'ESCALATED' ? undefined : 'Escalate',
                    onTertiaryAction: entry.decisionStatus === 'ESCALATED' ? undefined : () => void updateDecisionLedgerEntry(entry, 'ESCALATED'),
                  }))}
                />
              </div>
              <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium">Work intake</div>
                    <div className="text-xs text-muted-foreground">
                      {forms.activeProjectId
                        ? workIntakeReadiness
                          ? workIntakeReadiness.reason ?? 'Work intake ready'
                          : 'Work intake readiness not loaded'
                        : 'Select a project to capture incoming work and cadence.'}
                    </div>
                  </div>
                  <div className={`rounded-full px-2 py-1 text-xs font-medium ${workIntakeReady ? 'bg-emerald-500/10 text-emerald-700' : 'bg-amber-500/10 text-amber-700'}`}>
                    {workIntakeReadiness ? workIntakeReadiness.status : 'UNKNOWN'}
                  </div>
                </div>
                {workIntakeReadiness ? (
                  <div className="mt-2 space-y-2">
                    <div className="grid gap-2 text-xs text-muted-foreground md:grid-cols-4">
                      <div>Total items: {workIntakeReadiness.totalItems}</div>
                      <div>Open items: {workIntakeReadiness.openItems}</div>
                      <div>Highest priority: {workIntakeReadiness.highestPriority ?? 'n/a'}</div>
                      <div>Cadence: {workIntakeReadiness.cadence ?? 'n/a'}</div>
                    </div>
                    <div className="grid gap-2 text-xs text-muted-foreground md:grid-cols-3">
                      <div>Priority mix: P0 {workIntakeReadiness.prioritySummary.P0}, P1 {workIntakeReadiness.prioritySummary.P1}, P2 {workIntakeReadiness.prioritySummary.P2}, P3 {workIntakeReadiness.prioritySummary.P3}</div>
                      <div>Source mix: idea {workIntakeReadiness.sourceTypeSummary.idea}, user {workIntakeReadiness.sourceTypeSummary.user}, issue {workIntakeReadiness.sourceTypeSummary.issue}, ops {workIntakeReadiness.sourceTypeSummary.ops}, approval {workIntakeReadiness.sourceTypeSummary.approval}</div>
                      <div>Status mix: NEW {workIntakeReadiness.statusSummary.NEW}, ACCEPTED {workIntakeReadiness.statusSummary.ACCEPTED}, DEFERRED {workIntakeReadiness.statusSummary.DEFERRED}, CONVERTED {workIntakeReadiness.statusSummary.CONVERTED}</div>
                    </div>
                    <div className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                      <div className="font-medium text-foreground">Next step</div>
                      <div className="mt-1">{workIntakeReadiness.nextStep}</div>
                    </div>
                    <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                      <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Blockers</div>
                      {workIntakeReadiness.blockers.length > 0 ? (
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                          {workIntakeReadiness.blockers.map((blocker) => (
                            <li key={blocker}>{blocker}</li>
                          ))}
                        </ul>
                      ) : (
                        <div className="mt-2 text-xs text-emerald-700">No intake blockers. The queue can absorb new work.</div>
                      )}
                    </div>
                  </div>
                ) : null}
                <form onSubmit={(event) => void handleSaveWorkIntake(event)} className="mt-3 grid gap-2">
                  <div className="grid gap-2 md:grid-cols-2">
                    <TextField label="Work title" value={forms.workIntakeTitle} onChange={(value) => updateForm('workIntakeTitle', value)} required />
                    <TextField label="Owner ID" value={forms.workIntakeOwnerId} onChange={(value) => updateForm('workIntakeOwnerId', value)} placeholder="local-user" />
                  </div>
                  <TextAreaField label="Description" value={forms.workIntakeDescription} onChange={(value) => updateForm('workIntakeDescription', value)} />
                  <div className="grid gap-2 md:grid-cols-3">
                    <label className="grid gap-1 text-xs font-medium">
                      Source
                      <select value={forms.workIntakeSourceType} onChange={(event) => updateForm('workIntakeSourceType', event.currentTarget.value as ManagementForms['workIntakeSourceType'])} className="control-field">
                        <option value="idea">idea</option>
                        <option value="user">user</option>
                        <option value="issue">issue</option>
                        <option value="ops">ops</option>
                        <option value="approval">approval</option>
                      </select>
                    </label>
                    <label className="grid gap-1 text-xs font-medium">
                      Priority
                      <select value={forms.workIntakePriority} onChange={(event) => updateForm('workIntakePriority', event.currentTarget.value as ManagementForms['workIntakePriority'])} className="control-field">
                        <option value="P0">P0</option>
                        <option value="P1">P1</option>
                        <option value="P2">P2</option>
                        <option value="P3">P3</option>
                      </select>
                    </label>
                    <label className="grid gap-1 text-xs font-medium">
                      Cadence
                      <select value={forms.workIntakeCadence} onChange={(event) => updateForm('workIntakeCadence', event.currentTarget.value as ManagementForms['workIntakeCadence'])} className="control-field">
                        <option value="ad-hoc">ad-hoc</option>
                        <option value="daily">daily</option>
                        <option value="weekly">weekly</option>
                        <option value="sprint">sprint</option>
                      </select>
                    </label>
                  </div>
                  <TextAreaField label="Notes" value={forms.workIntakeNotes} onChange={(value) => updateForm('workIntakeNotes', value)} />
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" size="sm" className="w-fit" disabled={busy === 'work-intake-save' || !forms.activeProjectId.trim()}>
                      {busy === 'work-intake-save' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                      Add intake item
                    </Button>
                  </div>
                </form>
                {workIntakeBlocked ? (
                  <div className="mt-2 rounded-[16px] border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-800 shadow-sm">
                    Work intake gate is blocking downstream execution until readiness becomes READY.
                  </div>
                ) : null}
                <ItemList
                  empty={forms.activeProjectId ? 'No work intake items yet.' : 'Select a project to load work intake.'}
                  items={data.workIntakeItems.map((item) => ({
                    id: item.id,
                    title: item.title,
                    meta: `${item.status} · ${item.priority} · ${item.cadence}`,
                    detail: [
                      item.sourceType,
                      item.ownerId ? `owner ${item.ownerId}` : null,
                      item.description,
                      item.notes,
                    ]
                      .filter(Boolean)
                      .join(' · '),
                    actionLabel: item.status === 'NEW' ? 'Accept' : item.status === 'ACCEPTED' ? 'Convert' : item.status === 'DEFERRED' ? 'Reopen' : undefined,
                    onAction:
                      item.status === 'NEW'
                        ? () => void updateWorkIntakeItem(item, { status: 'ACCEPTED' })
                        : item.status === 'ACCEPTED'
                          ? () => void updateWorkIntakeItem(item, { status: 'CONVERTED' })
                          : item.status === 'DEFERRED'
                            ? () => void updateWorkIntakeItem(item, { status: 'NEW' })
                            : undefined,
                    secondaryActionLabel: item.status === 'CONVERTED' ? undefined : 'Defer',
                    onSecondaryAction: item.status === 'CONVERTED' ? undefined : () => void updateWorkIntakeItem(item, { status: 'DEFERRED' }),
                    tertiaryActionLabel: item.status === 'CONVERTED' ? undefined : 'Promote',
                    onTertiaryAction: item.status === 'CONVERTED' ? undefined : () => void updateWorkIntakeItem(item, { priority: item.priority === 'P0' ? 'P0' : item.priority === 'P1' ? 'P0' : item.priority === 'P2' ? 'P1' : 'P2' }),
                  }))} 
                />
              </div>
              <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium">Staffing / Handover</div>
                    <div className="text-xs text-muted-foreground">
                      {forms.activeProjectId
                        ? staffingReadiness
                          ? staffingReadiness.reason ?? 'Staffing ready'
                          : 'Staffing readiness not loaded'
                        : 'Select a project to map capacity, backups, and handover contracts.'}
                    </div>
                  </div>
                  <div className={`rounded-full px-2 py-1 text-xs font-medium ${staffingReady ? 'bg-emerald-500/10 text-emerald-700' : 'bg-amber-500/10 text-amber-700'}`}>
                    {staffingReadiness ? staffingReadiness.status : 'UNKNOWN'}
                  </div>
                </div>
                {staffingReadiness ? (
                  <div className="mt-2 space-y-2">
                    <div className="grid gap-2 text-xs text-muted-foreground md:grid-cols-3">
                      <div>Total assignments: {staffingReadiness.totalAssignments}</div>
                      <div>Open assignments: {staffingReadiness.openAssignments}</div>
                      <div>Handed off: {staffingReadiness.handedOffAssignments}</div>
                      <div>Missing backups: {staffingReadiness.missingBackups}</div>
                      <div>Missing handover summaries: {staffingReadiness.missingHandoverSummaries}</div>
                      <div>Missing dependency contracts: {staffingReadiness.missingDependencyContracts}</div>
                    </div>
                    <div className="grid gap-2 text-xs text-muted-foreground md:grid-cols-3">
                      <div>Capacity requested: {staffingReadiness.capacitySummary.requested}%</div>
                      <div>Average capacity: {staffingReadiness.capacitySummary.averageCapacityPercent}%</div>
                      <div>Dependencies linked: {staffingReadiness.dependencySummary.linkedAssignments}</div>
                    </div>
                    <div className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                      <div className="font-medium text-foreground">Next step</div>
                      <div className="mt-1">{staffingReadiness.nextStep}</div>
                    </div>
                    <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                      <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Blockers</div>
                      {staffingReadiness.blockers.length > 0 ? (
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                          {staffingReadiness.blockers.map((blocker) => (
                            <li key={blocker}>{blocker}</li>
                          ))}
                        </ul>
                      ) : (
                        <div className="mt-2 text-xs text-emerald-700">No staffing blockers. The team can absorb work.</div>
                      )}
                    </div>
                  </div>
                ) : null}
                <form onSubmit={(event) => void handleSaveStaffing(event)} className="mt-3 grid gap-2">
                  <div className="grid gap-2 md:grid-cols-2">
                    <TextField label="Role name" value={forms.staffingRoleName} onChange={(value) => updateForm('staffingRoleName', value)} required />
                    <TextField label="Assignee ID" value={forms.staffingAssigneeId} onChange={(value) => updateForm('staffingAssigneeId', value)} required />
                  </div>
                  <div className="grid gap-2 md:grid-cols-3">
                    <TextField label="Backup assignee ID" value={forms.staffingBackupAssigneeId} onChange={(value) => updateForm('staffingBackupAssigneeId', value)} placeholder="ag_backup" />
                    <TextField label="Capacity %" value={forms.staffingCapacityPercent} onChange={(value) => updateForm('staffingCapacityPercent', value)} placeholder="100" />
                    <label className="grid gap-1 text-xs font-medium">
                      Status
                      <select value={forms.staffingStatus} onChange={(event) => updateForm('staffingStatus', event.currentTarget.value as ManagementForms['staffingStatus'])} className="control-field">
                        <option value="OPEN">OPEN</option>
                        <option value="STAFFED">STAFFED</option>
                        <option value="HANDED_OFF">HANDED_OFF</option>
                      </select>
                    </label>
                  </div>
                  <TextAreaField label="Handover summary" value={forms.staffingHandoverSummary} onChange={(value) => updateForm('staffingHandoverSummary', value)} />
                  <div className="grid gap-2 md:grid-cols-2">
                    <TextField label="Dependency team" value={forms.staffingDependencyTeam} onChange={(value) => updateForm('staffingDependencyTeam', value)} placeholder="platform" />
                    <TextField label="Dependency contract" value={forms.staffingDependencyContract} onChange={(value) => updateForm('staffingDependencyContract', value)} placeholder="Escalation path" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" size="sm" className="w-fit" disabled={busy === 'staffing-save' || !forms.activeProjectId.trim()}>
                      {busy === 'staffing-save' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                      Add staffing assignment
                    </Button>
                  </div>
                </form>
                {staffingBlocked ? (
                  <div className="mt-2 rounded-[16px] border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-800 shadow-sm">
                    Staffing gate is blocking downstream execution until readiness becomes READY.
                  </div>
                ) : null}
                <ItemList
                  empty={forms.activeProjectId ? 'No staffing assignments yet.' : 'Select a project to load staffing assignments.'}
                  items={data.staffingAssignments.map((assignment) => ({
                    id: assignment.id,
                    title: assignment.roleName,
                    meta: `${assignment.status} · ${assignment.capacityPercent}%`,
                    detail: [
                      `assignee ${assignment.assigneeId}`,
                      assignment.backupAssigneeId ? `backup ${assignment.backupAssigneeId}` : null,
                      assignment.handoverSummary,
                      assignment.dependencyTeam ? `dependency ${assignment.dependencyTeam}` : null,
                      assignment.dependencyContract,
                    ]
                      .filter(Boolean)
                      .join(' · '),
                    actionLabel: assignment.status === 'OPEN' ? 'Staff' : assignment.status === 'STAFFED' ? 'Hand off' : undefined,
                    onAction:
                      assignment.status === 'OPEN'
                        ? () => void updateStaffingAssignment(assignment, { status: 'STAFFED' })
                        : assignment.status === 'STAFFED'
                          ? () => void updateStaffingAssignment(assignment, { status: 'HANDED_OFF' })
                          : undefined,
                    secondaryActionLabel: assignment.status === 'HANDED_OFF' ? 'Reopen' : undefined,
                    onSecondaryAction: assignment.status === 'HANDED_OFF' ? () => void updateStaffingAssignment(assignment, { status: 'OPEN' }) : undefined,
                    tertiaryActionLabel: assignment.status === 'OPEN' ? 'Mark handover' : undefined,
                    onTertiaryAction:
                      assignment.status === 'OPEN'
                        ? () => void updateStaffingAssignment(assignment, {
                            backupAssigneeId: assignment.backupAssigneeId ?? (forms.staffingBackupAssigneeId.trim() || undefined),
                            handoverSummary: assignment.handoverSummary ?? 'Handover package prepared',
                          })
                        : undefined,
                  }))}
                />
              </div>
              <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium">Performance / Health / Finance / Learning</div>
                    <div className="text-xs text-muted-foreground">
                      {forms.activeProjectId
                        ? projectScorecard
                          ? projectScorecard.summary.status === 'READY'
                            ? projectScorecard.summary.nextStep
                            : projectScorecard.summary.blockers[0] ?? 'Scorecard blocked'
                          : 'Scorecard not loaded'
                        : 'Select a project to review operating health and learning loop.'}
                    </div>
                  </div>
                  <div className={`rounded-full px-2 py-1 text-xs font-medium ${projectScorecard?.summary.status === 'READY' ? 'bg-emerald-500/10 text-emerald-700' : 'bg-amber-500/10 text-amber-700'}`}>
                    {projectScorecard ? projectScorecard.summary.status : 'UNKNOWN'}
                  </div>
                </div>
                {projectScorecard ? (
                  <>
                    <div className="mt-2 grid gap-2 text-xs text-muted-foreground md:grid-cols-4">
                      <div>Tasks: {projectScorecard.performance.completed}/{projectScorecard.performance.total}</div>
                      <div>Completion: {projectScorecard.performance.completionRate}%</div>
                      <div>Spent tokens: {projectScorecard.finance.spentTokens}</div>
                      <div>Learning items: {projectScorecard.learning.memories}</div>
                    </div>
                    <div className="mt-2 surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                      <div className="font-medium text-foreground">Summary</div>
                      <div className="mt-1">{projectScorecard.summary.nextStep}</div>
                      {projectScorecard.summary.blockers.length > 0 ? (
                        <ul className="mt-2 list-disc space-y-1 pl-4">
                          {projectScorecard.summary.blockers.map((blocker) => (
                            <li key={blocker}>{blocker}</li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                    <div className="mt-2 grid gap-2 md:grid-cols-2">
                      <div className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                        <div className="font-medium text-foreground">Health</div>
                        <div className="mt-1">Work intake: {projectScorecard.health.workIntake}</div>
                        <div className="mt-1">Staffing: {projectScorecard.health.staffing}</div>
                        <div className="mt-1">Team charter: {projectScorecard.health.teamCharter}</div>
                        <div className="mt-1">Decision ledger: {projectScorecard.health.decisionLedger}</div>
                        <div className="mt-1">Overall blockers: {projectScorecard.health.blockers.length}</div>
                      </div>
                      <div className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                        <div className="font-medium text-foreground">Finance</div>
                        <div className="mt-1">Budget tokens: {projectScorecard.finance.budgetTokens ?? 'n/a'}</div>
                        <div className="mt-1">Budget cost: {projectScorecard.finance.budgetCostMicros ?? 'n/a'}</div>
                        <div className="mt-1">Token utilization: {projectScorecard.finance.tokenUtilizationPercent ?? 'n/a'}%</div>
                        <div className="mt-1">Cost utilization: {projectScorecard.finance.costUtilizationPercent ?? 'n/a'}%</div>
                        <div className="mt-1">Remaining tokens: {projectScorecard.finance.remainingBudgetTokens ?? 'n/a'}</div>
                        <div className="mt-1">Remaining cost: {projectScorecard.finance.remainingBudgetCostMicros ?? 'n/a'}</div>
                        <div className="mt-1">Stop loss: {projectScorecard.finance.stopLossTriggered ? 'triggered' : 'clear'}</div>
                      </div>
                    </div>
                    <div className="mt-2 surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                      <div className="font-medium text-foreground">Task mix</div>
                      <div className="mt-1">Ready: {projectScorecard.performance.statusSummary.READY}</div>
                      <div className="mt-1">Running: {projectScorecard.performance.statusSummary.RUNNING}</div>
                      <div className="mt-1">Waiting dependency: {projectScorecard.performance.statusSummary.WAITING_DEPENDENCY}</div>
                      <div className="mt-1">Completed: {projectScorecard.performance.statusSummary.COMPLETED}</div>
                      <div className="mt-1">Cancelled: {projectScorecard.performance.statusSummary.CANCELLED}</div>
                    </div>
                    <div className="mt-2 surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                      <div className="font-medium text-foreground">Learning loop</div>
                      <div className="mt-1">Lessons: {projectScorecard.learning.lessons}</div>
                      <div className="mt-1">Conventions: {projectScorecard.learning.conventions}</div>
                      <div className="mt-1">Retros: {projectScorecard.learning.retros}</div>
                      <div className="mt-1">
                        Latest retro: {projectScorecard.learning.latestRetroAt ? formatTime(projectScorecard.learning.latestRetroAt) : 'n/a'}
                      </div>
                      {projectScorecard.learning.recentLessons.length > 0 ? (
                        <div className="mt-2 surface-panel-soft rounded-[18px] p-2.5 shadow-sm">
                          <div className="font-medium text-foreground">Recent lessons</div>
                          <ul className="mt-1 list-disc space-y-1 pl-4">
                            {projectScorecard.learning.recentLessons.map((lesson, index) => (
                              <li key={`${lesson}-${index}`}>
                                {lesson}
                                {projectScorecard.learning.recentLessonSources[index] ? ` · ${projectScorecard.learning.recentLessonSources[index]}` : ''}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  </>
                ) : null}
              </div>
              <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium">Authority boundary</div>
                    <div className="text-xs text-muted-foreground">
                      {forms.activeProjectId
                        ? authoritySummary
                          ? authoritySummary.reason ?? 'Authority boundary ready'
                          : 'Authority boundary not loaded'
                        : 'Select a project to inspect ownership and escalation.'
                    }
                    </div>
                  </div>
                  <div className={`rounded-full px-2 py-1 text-xs font-medium ${authoritySummary?.status === 'READY' ? 'bg-emerald-500/10 text-emerald-700' : 'bg-amber-500/10 text-amber-700'}`}>
                    {authoritySummary ? authoritySummary.status : 'UNKNOWN'}
                  </div>
                </div>
                {authoritySummary ? (
                  <>
                    <div className="mt-2 grid gap-2 text-xs text-muted-foreground md:grid-cols-3">
                      <div>Total decisions: {authoritySummary.totalDecisions}</div>
                      <div>High-risk decisions: {authoritySummary.highRiskDecisions}</div>
                      <div>Max escalation tier: {authoritySummary.maxEscalationTier}</div>
                    </div>
                    <div className="mt-2 grid gap-2 md:grid-cols-3">
                      {authoritySummary.policy.map((rule) => (
                        <div key={rule.tier} className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                          <div className="font-medium text-foreground">Tier {rule.tier} · {rule.role}</div>
                          <div className="mt-1">{rule.scope}</div>
                          <div className="mt-1">{rule.exceptionRule}</div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs">
                      {authoritySummary.authorityTiers.map((tier) => (
                        <span key={tier.tier} className="surface-panel-soft rounded-full border border-border/70 px-2.5 py-1 text-muted-foreground shadow-sm">
                          Tier {tier.tier}: {tier.owners.join(', ')}
                        </span>
                      ))}
                    </div>
                    <div className="mt-2 surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                      <div className="font-medium text-foreground">Team charter authority</div>
                      <div className="mt-1">{authoritySummary.teamCharter?.authoritySummary ?? 'No team charter authority summary yet.'}</div>
                    </div>
                    <ItemList
                      empty="No authority exceptions."
                      items={authoritySummary.exceptions.map((exception) => ({
                        id: exception.id,
                        title: exception.title,
                        meta: exception.severity,
                        detail: `${exception.reason} · ${exception.resolution}`,
                      }))}
                    />
                    <div className="mt-2 surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                      <div className="font-medium text-foreground">Escalation policy</div>
                      <div className="mt-2 grid gap-2 md:grid-cols-3">
                        {authoritySummary.policy.map((level) => (
                          <div key={level.tier} className="surface-panel-soft rounded-[18px] p-2.5 shadow-sm">
                            <div className="font-medium text-foreground">Tier {level.tier} · {level.role}</div>
                            <div className="mt-1">{level.scope}</div>
                            <div className="mt-1">{level.exceptionRule}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                ) : null}
                <ItemList
                  empty={forms.activeProjectId ? 'No authority domains derived yet.' : 'Select a project to load authority domains.'}
                  items={(authoritySummary?.domains ?? []).map((domain) => ({
                    id: domain.ownerId,
                    title: domain.ownerId,
                    meta: `${domain.decisions} decisions · tier ${domain.tier}`,
                    detail: [
                      `categories ${domain.categories.join(', ')}`,
                      `high risk ${domain.highRiskDecisions}`,
                      `escalation ${domain.escalationPath.join(' → ')}`,
                      domain.authorityBoundaries.length > 0 ? `boundaries ${domain.authorityBoundaries.join(' | ')}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · '),
                  }))}
                />
              </div>
              <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium">Leadership gate</div>
                    <div className="text-xs text-muted-foreground">
                      {forms.activeProjectId
                        ? leadershipSummary
                          ? leadershipSummary.reason ?? 'Leadership gate ready'
                          : 'Leadership gate not loaded'
                        : 'Select a project to inspect leadership readiness.'}
                    </div>
                  </div>
                  <div className={`rounded-full px-2 py-1 text-xs font-medium ${leadershipSummary?.status === 'READY' ? 'bg-emerald-500/10 text-emerald-700' : 'bg-amber-500/10 text-amber-700'}`}>
                    {leadershipSummary ? leadershipSummary.status : 'UNKNOWN'}
                  </div>
                </div>
              {leadershipSummary ? (
                  <>
                    <div className="mt-2 grid gap-2 text-xs text-muted-foreground md:grid-cols-4">
                      <div>Decision entries: {leadershipSummary.decisionLedger.totalEntries}</div>
                      <div>High-risk entries: {leadershipSummary.decisionLedger.highRiskEntries}</div>
                      <div>Evidence gaps: {leadershipSummary.decisionLedger.missingEvidenceEntries}</div>
                      <div>Authority exceptions: {leadershipSummary.authority.exceptions.length}</div>
                    </div>
                    <div className="mt-2 surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                      <div className="font-medium text-foreground">Next step</div>
                      <div className="mt-1">{leadershipSummary.nextStep}</div>
                    </div>
                    <div className="mt-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                      <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Blockers</div>
                      {leadershipSummary.blockers.length > 0 ? (
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                          {leadershipSummary.blockers.map((blocker) => (
                            <li key={blocker}>{blocker}</li>
                          ))}
                        </ul>
                      ) : (
                        <div className="mt-2 text-xs text-emerald-700">No leadership blockers. The project is launch-ready.</div>
                      )}
                    </div>
                  </>
                ) : null}
              </div>
              <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium">Context broker</div>
                    <div className="text-xs text-muted-foreground">
                      {forms.activeProjectId
                        ? contextBrokerSummary
                          ? contextBrokerSummary.reason ?? 'Context broker ready'
                          : 'Context broker not loaded'
                        : 'Select a project to inspect snapshot and compaction readiness.'}
                    </div>
                  </div>
                  <div className={`rounded-full px-2 py-1 text-xs font-medium ${contextBrokerSummary?.status === 'READY' ? 'bg-emerald-500/10 text-emerald-700' : 'bg-amber-500/10 text-amber-700'}`}>
                    {contextBrokerSummary ? contextBrokerSummary.status : 'UNKNOWN'}
                  </div>
                </div>
                {contextBrokerSummary ? (
                  <>
                    <div className="mt-2 grid gap-2 text-xs text-muted-foreground md:grid-cols-4">
                      <div>Primary conversation: {contextBrokerSummary.primaryConversationId ?? 'n/a'}</div>
                      <div>Total messages: {contextBrokerSummary.snapshot?.totalMessages ?? 0}</div>
                      <div>Compactable messages: {contextBrokerSummary.snapshot?.compactableMessageCount ?? 0}</div>
                      <div>Merge candidates: {contextBrokerSummary.snapshot?.mergeCandidateCount ?? 0}</div>
                    </div>
                    <div className="mt-2 grid gap-2 md:grid-cols-2">
                      <div className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                        <div className="font-medium text-foreground">Snapshot</div>
                        <div className="mt-1">Conversation: {contextBrokerSummary.snapshot?.conversationTitle ?? 'n/a'}</div>
                        <div className="mt-1">Status: {contextBrokerSummary.snapshot?.status ?? 'n/a'}</div>
                        <div className="mt-1">Pinned messages: {contextBrokerSummary.snapshot?.pinnedMessageIds.length ?? 0}</div>
                      </div>
                      <div className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                        <div className="font-medium text-foreground">Merge preview</div>
                        <div className="mt-1">Candidate count: {contextBrokerSummary.mergePreview?.candidateCount ?? 0}</div>
                        <div className="mt-1">
                          Candidate ids: {contextBrokerSummary.mergePreview?.candidateMessageIds.slice(0, 4).join(', ') || 'n/a'}
                          {contextBrokerSummary.mergePreview && contextBrokerSummary.mergePreview.candidateMessageIds.length > 4 ? '…' : ''}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                      <div className="font-medium text-foreground">Compaction plan</div>
                      <div className="mt-1">Action: {contextBrokerSummary.compactionPlan?.action ?? 'n/a'}</div>
                      <div className="mt-1">Reason: {contextBrokerSummary.compactionPlan?.reason ?? 'n/a'}</div>
                      <div className="mt-1">Next step: {contextBrokerSummary.compactionPlan?.nextStep ?? 'n/a'}</div>
                      <div className="mt-1">
                        Strategy: {contextBrokerSummary.compactionPlan ? `${contextBrokerSummary.compactionPlan.mergeStrategy.mode} · batch ${contextBrokerSummary.compactionPlan.mergeStrategy.batchSize} · parallel ${contextBrokerSummary.compactionPlan.mergeStrategy.parallelBatches}` : 'n/a'}
                      </div>
                    </div>
                    <div className="mt-2 surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                      <div className="font-medium text-foreground">Latest summary</div>
                      <div className="mt-1 whitespace-pre-wrap">
                        {contextBrokerSummary.snapshot?.latestSummary?.summary
                          ? contextBrokerSummary.snapshot.latestSummary.summary.slice(0, 240)
                          : 'No summary yet. Run compaction or keep the conversation active until one is generated.'}
                        {contextBrokerSummary.snapshot?.latestSummary?.summary && contextBrokerSummary.snapshot.latestSummary.summary.length > 240 ? '…' : ''}
                      </div>
                    </div>
                    <div className="mt-2 surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                      <div className="font-medium text-foreground">Next step</div>
                      <div className="mt-1">{contextBrokerSummary.nextStep}</div>
                    </div>
                    <div className="mt-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                      <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Blockers</div>
                      {contextBrokerSummary.blockers.length > 0 ? (
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                          {contextBrokerSummary.blockers.map((blocker) => (
                            <li key={blocker}>{blocker}</li>
                          ))}
                        </ul>
                      ) : (
                        <div className="mt-2 text-xs text-emerald-700">No context broker blockers. The snapshot is ready for continued work.</div>
                      )}
                    </div>
                  </>
                ) : null}
              </div>
              <Panel icon={<Boxes className="size-4 text-muted-foreground" />} title="Goal ledger" description="Inspect the goal graph, drift state, and rewrite history for the active project.">
                <div className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                  <div className="grid gap-2 md:grid-cols-4">
                    <Metric label="Goals" value={goalGraph?.summary.totalGoals ?? 0} total={goalGraph?.summary.totalGoals ?? 0} />
                    <Metric label="Active" value={goalGraph?.summary.activeGoals ?? 0} total={goalGraph?.summary.totalGoals ?? 0} />
                    <Metric label="Open drifts" value={goalGraph?.summary.openDrifts ?? 0} total={goalGraph?.summary.totalGoals ?? 0} />
                    <Metric label="Resolved" value={goalGraph?.summary.resolvedDrifts ?? 0} total={goalGraph?.summary.totalGoals ?? 0} />
                  </div>
                  <div className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                    <div className="font-medium text-foreground">Summary</div>
                    <div className="mt-1">State: {goalGraph?.summary.driftState ?? 'n/a'}</div>
                    <div className="mt-1">Blocked goals: {goalGraph?.summary.blockedGoals ?? 0}</div>
                    <div className="mt-1">Completed goals: {goalGraph?.summary.completedGoals ?? 0}</div>
                    {goalGraph?.summary.blockers.length ? (
                      <ul className="mt-2 list-disc space-y-1 pl-4">
                        {goalGraph.summary.blockers.map((blocker) => (
                          <li key={blocker}>{blocker}</li>
                        ))}
                      </ul>
                    ) : (
                      <div className="mt-2 text-emerald-700">No goal drift blockers.</div>
                    )}
                  </div>
                  <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                    <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Goal graph</div>
                    <ItemList
                      empty={forms.activeProjectId ? 'No goals recorded for this project.' : 'Select a project to load goal graph.'}
                      items={goalGraph?.nodes.slice(0, 6).map((node) => ({
                        id: node.goal.id,
                        title: node.goal.title,
                        meta: `${node.goal.status} · ${node.goal.kind}`,
                        detail: [
                          node.goal.expectedProjectStatus ? `expects ${node.goal.expectedProjectStatus}` : null,
                          `signals ${node.goal.expectedSignals.length}`,
                          `incoming ${node.incoming.length}`,
                          `outgoing ${node.outgoing.length}`,
                        ]
                          .filter(Boolean)
                          .join(' · '),
                      })) ?? []}
                    />
                  </div>
                  <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                    <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Drift events</div>
                    <ItemList
                      empty={forms.activeProjectId ? 'No goal drift events yet.' : 'Select a project to load drift events.'}
                      items={goalGraph?.driftEvents.slice(0, 4).map((event) => ({
                        id: event.id,
                        title: event.driftType,
                        meta: `${event.status} · ${event.severity}`,
                        detail: [
                          event.goalId ? `goal ${event.goalId}` : null,
                          event.reason,
                          event.observedProjectStatus ? `observed ${event.observedProjectStatus}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · '),
                      })) ?? []}
                    />
                  </div>
                </div>
              </Panel>
              <Panel icon={<Boxes className="size-4 text-muted-foreground" />} title="Canonical world state" description="Inspect desired, observed, and drifted project state for reconciliation.">
                <div className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                  <div className="grid gap-2 md:grid-cols-4">
                    <Metric label="Total" value={worldState?.summary.total ?? 0} total={worldState?.summary.total ?? 0} />
                    <Metric label="Desired" value={worldState?.summary.desired ?? 0} total={worldState?.summary.total ?? 0} />
                    <Metric label="Observed" value={worldState?.summary.observed ?? 0} total={worldState?.summary.total ?? 0} />
                    <Metric label="Drifted" value={worldState?.summary.drifted ?? 0} total={worldState?.summary.total ?? 0} />
                  </div>
                  <div className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                    <div className="font-medium text-foreground">Reconciliation</div>
                    <div className="mt-1">State: {worldState?.summary.reconciliationState ?? 'n/a'}</div>
                    <div className="mt-1">Desired items: {worldState?.summary.desired ?? 0}</div>
                    <div className="mt-1">Observed items: {worldState?.summary.observed ?? 0}</div>
                    {worldState?.summary.driftedSubjects.length ? (
                      <div className="mt-2">Drifted subjects: {worldState.summary.driftedSubjects.join(', ')}</div>
                    ) : (
                      <div className="mt-2 text-emerald-700">No world state drift detected.</div>
                    )}
                  </div>
                  <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                    <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">World items</div>
                    <ItemList
                      empty={forms.activeProjectId ? 'No world state items recorded.' : 'Select a project to load world state.'}
                      items={worldState?.items.slice(0, 6).map((item) => ({
                        id: item.id,
                        title: `${item.subjectType}:${item.subjectKey}`,
                        meta: `${item.reconciliationState} · v${item.version}`,
                        detail: [
                          item.driftReason,
                          `desired ${JSON.stringify(item.desiredState).slice(0, 64)}`,
                          item.observedAt ? `observed ${formatTime(item.observedAt)}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · '),
                      })) ?? []}
                    />
                  </div>
                </div>
              </Panel>
              <Panel icon={<Boxes className="size-4 text-muted-foreground" />} title="Workflow ownership" description="Inspect leader election, epoch fencing, and split-brain risk for the active project.">
                <div className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                  <div className="grid gap-2 md:grid-cols-4">
                    <Metric label="Leaders" value={workflowOwnership?.summary.leaders ?? 0} total={workflowOwnership?.summary.total ?? 0} />
                    <Metric label="Contended" value={workflowOwnership?.summary.contended ?? 0} total={workflowOwnership?.summary.total ?? 0} />
                    <Metric label="Expired" value={workflowOwnership?.summary.expired ?? 0} total={workflowOwnership?.summary.total ?? 0} />
                    <Metric label="Takeovers" value={workflowOwnership?.summary.takeoverCount ?? 0} total={workflowOwnership?.summary.total ?? 0} />
                  </div>
                  <div className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                    <div className="font-medium text-foreground">Election state</div>
                    <div className="mt-1">State: {workflowOwnership?.summary.electionState ?? 'n/a'}</div>
                    <div className="mt-1">Risk scopes: {workflowOwnership?.summary.riskScopes.join(', ') || 'none'}</div>
                  </div>
                  <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                    <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Ownerships</div>
                    <ItemList
                      empty={forms.activeProjectId ? 'No workflow ownerships recorded.' : 'Select a project to load workflow ownership.'}
                      items={workflowOwnership?.ownerships.slice(0, 6).map((ownership) => ({
                        id: ownership.id,
                        title: `${ownership.scopeType}:${ownership.scopeKey}`,
                        meta: `${ownership.leaderState} · epoch ${ownership.epoch}`,
                        detail: [
                          `owner ${ownership.ownerId}`,
                          `kind ${ownership.ownerKind}`,
                          ownership.leaseExpiresAt ? `lease ${formatTime(ownership.leaseExpiresAt)}` : null,
                          ownership.contentionReason ? `reason ${ownership.contentionReason}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · '),
                      })) ?? []}
                    />
                  </div>
                  <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                    <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Ownership events</div>
                    <ItemList
                      empty={forms.activeProjectId ? 'No ownership events yet.' : 'Select a project to load ownership events.'}
                      items={workflowOwnership?.events.slice(0, 4).map((event) => ({
                        id: event.id,
                        title: event.eventType,
                        meta: `${event.ownerKind} · epoch ${event.epoch}`,
                        detail: [
                          `scope ${event.scopeType}:${event.scopeKey}`,
                          event.reason,
                          event.leaseExpiresAt ? `lease ${formatTime(event.leaseExpiresAt)}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · '),
                      })) ?? []}
                    />
                  </div>
                </div>
              </Panel>
              <Panel icon={<Boxes className="size-4 text-muted-foreground" />} title="Service catalog" description="Inspect cross-team service contracts, bindings, and compatibility windows for the active project.">
                <div className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                  <div className="grid gap-2 md:grid-cols-4">
                    <Metric label="Services" value={serviceCatalog?.totalServices ?? 0} total={serviceCatalog?.totalServices ?? 0} />
                    <Metric label="Bindings" value={serviceCatalog?.totalBindings ?? 0} total={serviceCatalog?.totalBindings ?? 0} />
                    <Metric label="Blocked" value={serviceCatalog?.blockedBindings ?? 0} total={serviceCatalog?.totalBindings ?? 0} />
                    <Metric label="Deprecated" value={serviceCatalog?.deprecatedServices ?? 0} total={serviceCatalog?.totalServices ?? 0} />
                  </div>
                  <div className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                    <div className="font-medium text-foreground">Readiness</div>
                    <div className="mt-1">State: {serviceCatalog?.status ?? 'n/a'}</div>
                    <div className="mt-1">Reason: {serviceCatalog?.reason ?? 'n/a'}</div>
                  </div>
                  <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                    <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Services</div>
                    <ItemList
                      empty={forms.activeProjectId ? 'No service contracts defined.' : 'Select a project to load service catalog.'}
                      items={serviceCatalog?.services.slice(0, 6).map((service) => ({
                        id: service.id,
                        title: service.serviceName,
                        meta: `${service.status} · ${service.contractVersion}`,
                        detail: [
                          service.owningTeam,
                          `${service.sloMs}ms`,
                          `${service.availabilityTargetBps}bps`,
                          service.consumerTeams.length ? `consumers ${service.consumerTeams.join(', ')}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · '),
                      })) ?? []}
                    />
                  </div>
                  <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                    <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Bindings</div>
                    <ItemList
                      empty={forms.activeProjectId ? 'No service bindings defined.' : 'Select a project to load service bindings.'}
                      items={serviceCatalog?.bindings.slice(0, 6).map((binding) => ({
                        id: binding.id,
                        title: binding.providerServiceId,
                        meta: `${binding.bindingStatus} · v${binding.requiredVersion}`,
                        detail: [
                          `consumer ${binding.consumerProjectId}`,
                          binding.consumerTeam,
                          binding.compatibilityAligned ? 'compatibility aligned' : 'compatibility drift',
                          binding.versionAligned ? 'version aligned' : 'version drift',
                        ]
                          .filter(Boolean)
                          .join(' · '),
                      })) ?? []}
                    />
                  </div>
                </div>
              </Panel>
              <Panel icon={<Boxes className="size-4 text-muted-foreground" />} title="Epistemic ledger" description="Track facts, assumptions, unknowns, and calibration drift for the active project.">
                <div className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                  <div className="grid gap-2 md:grid-cols-4">
                    <Metric label="Entries" value={epistemicLedger?.summary.total ?? 0} total={epistemicLedger?.summary.total ?? 0} />
                    <Metric label="Unknowns" value={epistemicLedger?.summary.unknownRegistryCount ?? 0} total={epistemicLedger?.summary.total ?? 0} />
                    <Metric label="Calibrated" value={epistemicLedger?.summary.calibrated ?? 0} total={epistemicLedger?.summary.total ?? 0} />
                    <Metric label="Health" value={epistemicLedger?.summary.epistemicHealth === 'red' ? 0 : epistemicLedger?.summary.epistemicHealth === 'amber' ? 1 : 2} total={2} />
                  </div>
                  <div className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                    <div className="font-medium text-foreground">Summary</div>
                    <div className="mt-1">Health: {epistemicLedger?.summary.epistemicHealth ?? 'n/a'}</div>
                    <div className="mt-1">Mean calibration delta: {epistemicLedger?.summary.meanCalibrationDelta ?? 'n/a'}</div>
                    <div className="mt-1">Unknown subjects: {epistemicLedger?.summary.unknownSubjects.join(', ') || 'none'}</div>
                    <div className="mt-1">
                      Fact / assumption / unknown / hypothesis: {epistemicLedger?.summary.facts ?? 0} / {epistemicLedger?.summary.assumptions ?? 0} / {epistemicLedger?.summary.unknowns ?? 0} / {epistemicLedger?.summary.hypotheses ?? 0}
                    </div>
                  </div>
                  <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                    <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Entries</div>
                    <ItemList
                      empty={forms.activeProjectId ? 'No epistemic entries recorded.' : 'Select a project to load epistemic entries.'}
                      items={epistemicLedger?.entries.slice(0, 6).map((entry) => ({
                        id: entry.id,
                        title: entry.statement,
                        meta: `${entry.status} · ${entry.kind} · ${entry.calibrationState}`,
                        detail: [
                          `${entry.subjectType}:${entry.subjectKey}`,
                          `confidence ${entry.confidence}`,
                          entry.unknownReason,
                        ]
                          .filter(Boolean)
                          .join(' · '),
                      })) ?? []}
                    />
                  </div>
                  <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                    <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Calibration events</div>
                    <ItemList
                      empty={forms.activeProjectId ? 'No calibration events yet.' : 'Select a project to load calibration events.'}
                      items={epistemicLedger?.calibrationEvents.slice(0, 4).map((event) => ({
                        id: event.id,
                        title: event.outcome,
                        meta: `${event.calibrationState} · delta ${event.delta}`,
                        detail: [
                          `entry ${event.entryId}`,
                          event.notes,
                          `observed ${event.observedConfidence}`,
                        ]
                          .filter(Boolean)
                          .join(' · '),
                      })) ?? []}
                    />
                  </div>
                </div>
              </Panel>
              <Panel icon={<Boxes className="size-4 text-muted-foreground" />} title="Evidence planner" description="Turn uncertainty, drift, and unknowns into prioritized evidence-acquisition work.">
                <div className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                  <div className="grid gap-2 md:grid-cols-4">
                    <Metric label="Actions" value={evidencePlan?.summary.totalActions ?? 0} total={evidencePlan?.summary.totalActions ?? 0} />
                    <Metric label="High" value={evidencePlan?.summary.highPriority ?? 0} total={evidencePlan?.summary.totalActions ?? 0} />
                    <Metric label="Expected IG" value={Math.round((evidencePlan?.summary.expectedInformationGain ?? 0) * 100)} total={100} />
                    <Metric label="State" value={evidencePlan?.summary.plannerState === 'critical' ? 0 : evidencePlan?.summary.plannerState === 'active' ? 1 : 2} total={2} />
                  </div>
                  <div className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                    <div className="font-medium text-foreground">Summary</div>
                    <div className="mt-1">State: {evidencePlan?.summary.plannerState ?? 'n/a'}</div>
                    <div className="mt-1">Focus areas: {evidencePlan?.summary.focusAreas.join(', ') || 'none'}</div>
                    <div className="mt-1">
                      Priority mix: H {evidencePlan?.summary.highPriority ?? 0} / M {evidencePlan?.summary.mediumPriority ?? 0} / L {evidencePlan?.summary.lowPriority ?? 0}
                    </div>
                  </div>
                  <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                    <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Actions</div>
                    <ItemList
                      empty={forms.activeProjectId ? 'No evidence actions generated.' : 'Select a project to load evidence actions.'}
                      items={evidencePlan?.actions.slice(0, 6).map((action) => ({
                        id: action.id,
                        title: action.title,
                        meta: `${action.priority} · IG ${Math.round(action.expectedInformationGain * 100)}%`,
                        detail: [
                          `${action.subjectType}:${action.subjectKey}`,
                          action.reason,
                          action.evidenceSources.join(', '),
                        ]
                          .filter(Boolean)
                          .join(' · '),
                      })) ?? []}
                    />
                  </div>
                </div>
              </Panel>
              <form onSubmit={(event) => void handleCreateProjectTask(event)} className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="grid gap-2 md:grid-cols-3">
                  <TextField label="Task title" value={forms.taskTitle} onChange={(value) => updateForm('taskTitle', value)} required />
                  <TextField label="Depends on task IDs" value={forms.taskDependsOn} onChange={(value) => updateForm('taskDependsOn', value)} />
                  <TextField label="Lease owner" value={forms.taskLeaseOwner} onChange={(value) => updateForm('taskLeaseOwner', value)} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" size="sm" disabled={busy === 'project-task-create' || teamCharterBlocked}>
                    {busy === 'project-task-create' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                    Create task
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => void claimProjectTask()} disabled={busy === 'project-task-claim' || teamCharterBlocked}>
                    {busy === 'project-task-claim' ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                    Claim ready task
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => void runEnterpriseAcceptance()} disabled={busy?.startsWith('project-acceptance-') || teamCharterBlocked || decisionLedgerBlocked}>
                    {busy?.startsWith('project-acceptance-') ? <Loader2 className="size-3.5 animate-spin" /> : <ClipboardCheck className="size-3.5" />}
                    Run enterprise acceptance
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => void runDeliveryDossier()} disabled={busy?.startsWith('project-dossier-') || teamCharterBlocked || decisionLedgerBlocked}>
                    {busy?.startsWith('project-dossier-') ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                    Run delivery dossier
                  </Button>
                </div>
                {teamCharterBlocked || decisionLedgerBlocked ? (
                  <div className="rounded-[16px] border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-800 shadow-sm">
                    {(teamCharterBlocked ? 'Team charter gate' : 'Decision ledger gate')} is blocking execution until readiness becomes READY.
                  </div>
                ) : null}
              </form>
              {acceptanceRun ? (
                <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium">
                        {acceptanceRun.projectName} · {acceptanceRun.deploymentProfile}
                      </div>
                      <div className="text-xs text-muted-foreground">{acceptanceRun.summary}</div>
                    </div>
                    <div className={`rounded-full px-2 py-1 text-xs font-medium ${acceptanceRun.passed ? 'bg-emerald-500/10 text-emerald-700' : 'bg-rose-500/10 text-rose-700'}`}>
                      {acceptanceRun.passed ? 'Passed' : 'Blocked'}
                    </div>
                  </div>
                  <ItemList
                    empty="No acceptance checks."
                    items={acceptanceRun.checks.map((check) => ({
                      id: check.id,
                      title: check.title,
                      meta: `${check.domain} · ${check.passed ? 'passed' : 'failed'}`,
                      detail: [
                        check.evidence.length > 0 ? `Evidence: ${check.evidence.join(' | ')}` : null,
                        check.blockers.length > 0 ? `Blockers: ${check.blockers.join(' | ')}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · '),
                    }))}
                  />
                </div>
              ) : null}
              {deliveryDossierRun ? (
                <div className="surface-panel-soft rounded-[22px] p-4 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium">
                        {deliveryDossierRun.projectName} · {deliveryDossierRun.deploymentProfile}
                      </div>
                      <div className="text-xs text-muted-foreground">{deliveryDossierRun.summary}</div>
                    </div>
                    <div className={`rounded-full px-2 py-1 text-xs font-medium ${deliveryDossierRun.passed ? 'bg-emerald-500/10 text-emerald-700' : 'bg-rose-500/10 text-rose-700'}`}>
                      {deliveryDossierRun.passed ? 'Passed' : 'Blocked'}
                    </div>
                  </div>
                  <ItemList
                    empty="No delivery dossier checks."
                    items={deliveryDossierRun.checks.map((check) => ({
                      id: check.id,
                      title: check.title,
                      meta: `${check.domain} · ${check.passed ? 'passed' : 'failed'}`,
                      detail: [
                        check.evidence.length > 0 ? `Evidence: ${check.evidence.join(' | ')}` : null,
                        check.blockers.length > 0 ? `Blockers: ${check.blockers.join(' | ')}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · '),
                    }))}
                  />
                </div>
              ) : null}
              <ItemList
                empty={forms.activeProjectId ? 'No tasks for selected project.' : 'Select a project to load tasks.'}
                items={data.projectTasks.map((task) => ({
                  id: task.id,
                  title: task.title,
                  meta: `${task.status} · v${task.version}`,
                  detail: task.leaseOwner ? `lease ${task.leaseOwner} until ${formatTime(task.leaseExpiresAt)}` : task.kind,
                  actionLabel: task.status === 'COMPLETED' ? undefined : 'Complete',
                  onAction: task.status === 'COMPLETED' ? undefined : () => void completeProjectTask(task),
                }))}
              />
              <form onSubmit={(event) => void handleCreateProjectApproval(event)} className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="grid gap-2 md:grid-cols-[140px_1fr]">
                  <label className="grid gap-1 text-xs font-medium">
                    Risk
                    <select value={forms.approvalRiskLevel} onChange={(event) => updateForm('approvalRiskLevel', event.currentTarget.value as ManagementForms['approvalRiskLevel'])} className="control-field">
                      <option value="low">low</option>
                      <option value="medium">medium</option>
                      <option value="high">high</option>
                    </select>
                  </label>
                  <TextField label="Approval request JSON" value={forms.approvalRequest} onChange={(value) => updateForm('approvalRequest', value)} required />
                </div>
                <Button type="submit" size="sm" className="w-fit" disabled={busy === 'project-approval-create'}>
                  {busy === 'project-approval-create' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                  Create approval
                </Button>
              </form>
              <ItemList
                empty="No approvals for selected project."
                items={data.projectApprovals.map((approval) => ({
                  id: approval.id,
                  title: JSON.stringify(approval.request),
                  meta: `${approval.status} · ${approval.riskLevel}`,
                  detail: approval.decisionReason ?? formatTime(approval.createdAt),
                  actionLabel: approval.status === 'PENDING' ? 'Approve' : undefined,
                  onAction: approval.status === 'PENDING' ? () => void resolveProjectApproval(approval, 'APPROVED') : undefined,
                  secondaryActionLabel: approval.status === 'PENDING' ? 'Reject' : undefined,
                  onSecondaryAction: approval.status === 'PENDING' ? () => void resolveProjectApproval(approval, 'REJECTED') : undefined,
                }))}
              />
              <ItemList
                empty="No project events for selected project."
                items={data.projectEvents.map((event) => ({
                  id: event.id,
                  title: event.type,
                  meta: event.actorType,
                  detail: JSON.stringify(event.payload),
                }))}
              />
            </Panel>

            <Panel
              icon={<Wrench className="size-4 text-muted-foreground" />}
              title="Skill editor"
              description="Create, update, bind, and tune trigger keywords."
            >
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-accent">
                  <Upload className="size-3.5" />
                  Import Skill
                  <input
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={(e) => void handleImportSkills(e.target.files)}
                    disabled={busy === 'skill-import'}
                  />
                </label>
              </div>
              <form onSubmit={(event) => void handleSaveSkill(event)} className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="grid gap-2 md:grid-cols-2">
                  <TextField label="Skill name" value={forms.skillName} onChange={(value) => updateForm('skillName', value)} required />
                  <TextField label="Bind agent ID" value={forms.skillAgentId} onChange={(value) => updateForm('skillAgentId', value)} placeholder="global if empty" />
                </div>
                <TextField label="Description" value={forms.skillDescription} onChange={(value) => updateForm('skillDescription', value)} />
                <TextField label="Keywords" value={forms.skillKeywords} onChange={(value) => updateForm('skillKeywords', value)} placeholder="release, review" />
                <TextField label="Tags" value={forms.skillTags} onChange={(value) => updateForm('skillTags', value)} placeholder="ops, e2e" />
                <TextAreaField label="Skill content" value={forms.skillContent} onChange={(value) => updateForm('skillContent', value)} required />
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" size="sm" disabled={busy === 'skill'}>
                    {busy === 'skill' ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                    Save skill
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setForms((current) => ({ ...current, skillId: '', skillName: '', skillDescription: '', skillContent: '', skillAgentId: '', skillKeywords: '', skillTags: '' }))}>
                    New skill
                  </Button>
                </div>
              </form>
              <ItemList
                empty="No skills registered."
                items={data.agentSkills.map((skill) => ({
                  id: skill.id,
                  title: skill.name,
                  meta: skill.agentId ?? 'global',
                  detail: `${skill.description} · ${skill.triggerKeywords.join(', ') || 'no keywords'}`,
                  actionLabel: 'Edit skill',
                  onAction: () => loadSkillIntoEditor(skill),
                  secondaryActionLabel: 'Delete skill',
                  secondaryActionIcon: <Trash2 className="size-3.5" />,
                  onSecondaryAction: () => void deleteSkill(skill.id),
                  tertiaryActionLabel: 'Export JSON',
                  tertiaryActionIcon: <Download className="size-3.5" />,
                  onTertiaryAction: () => void exportSkill(skill),
                }))}
              />
            </Panel>

            <Panel icon={<Search className="size-4 text-muted-foreground" />} title="Project memory" description="Search scoped memories and archive stale entries.">
              <form onSubmit={(event) => void handleMemorySearch(event)} className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="grid gap-2 md:grid-cols-3">
                  <TextField label="Project filter" value={forms.memoryProjectId} onChange={(value) => updateForm('memoryProjectId', value)} />
                  <TextField label="Memory search" value={forms.memorySearch} onChange={(value) => updateForm('memorySearch', value)} />
                  <label className="grid gap-1 text-xs font-medium">
                    Type
                    <select value={forms.memoryType} onChange={(event) => updateForm('memoryType', event.currentTarget.value)} className="control-field">
                      <option value="">all</option>
                      <option value="fact">fact (事实)</option>
                      <option value="decision">decision (决策)</option>
                      <option value="lesson">lesson (教训)</option>
                      <option value="convention">convention (约定)</option>
                    </select>
                  </label>
                </div>
                <Button type="submit" size="sm" className="w-fit" disabled={busy === 'memory-search'}>
                  {busy === 'memory-search' ? <Loader2 className="size-3.5 animate-spin" /> : <Search className="size-3.5" />}
                  Search memory
                </Button>
              </form>
              <ItemList
                empty="No project memories recorded."
                items={data.projectMemories.map((memory) => ({
                  id: memory.id,
                  title: memory.content,
                  meta: `${memory.type} · ${memory.source}`,
                  detail: memory.projectId,
                  actionLabel: 'Archive memory',
                  actionIcon: <Trash2 className="size-3.5" />,
                  onAction: () => void archiveMemory(memory.id),
                }))}
              />
            </Panel>

            <Panel icon={<CheckCircle2 className="size-4 text-muted-foreground" />} title="Memory governance" description="Track active, revoked, and expired memories with explicit invalidation metadata.">
              <div className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="grid gap-2 sm:grid-cols-4">
                  <Metric label="Total" value={data.projectMemoryGovernanceSummary?.total ?? 0} total={data.projectMemoryGovernanceItems.length} />
                  <Metric label="Active" value={data.projectMemoryGovernanceSummary?.active ?? 0} total={data.projectMemoryGovernanceItems.length} />
                  <Metric label="Revoked" value={data.projectMemoryGovernanceSummary?.revoked ?? 0} total={data.projectMemoryGovernanceItems.length} />
                  <Metric label="Expired" value={data.projectMemoryGovernanceSummary?.expired ?? 0} total={data.projectMemoryGovernanceItems.length} />
                </div>
                <form onSubmit={(event) => void handleSaveMemoryGovernance(event)} className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                  <div className="grid gap-2 md:grid-cols-2">
                    <label className="grid gap-1 text-xs font-medium">
                      Memory
                      <select
                        value={forms.memoryGovernanceMemoryId}
                        onChange={(event) => updateForm('memoryGovernanceMemoryId', event.currentTarget.value)}
                        className="control-field"
                        required
                      >
                        <option value="">Select a memory</option>
                        {data.projectMemories.map((memory) => (
                          <option key={memory.id} value={memory.id}>
                            {memory.type} · {memory.content.slice(0, 48)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1 text-xs font-medium">
                      Status
                      <select
                        value={forms.memoryGovernanceStatus}
                        onChange={(event) => updateForm('memoryGovernanceStatus', event.currentTarget.value as ManagementForms['memoryGovernanceStatus'])}
                        className="control-field"
                      >
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="REVOKED">REVOKED</option>
                        <option value="EXPIRED">EXPIRED</option>
                      </select>
                    </label>
                  </div>
                  <div className="grid gap-2 md:grid-cols-2">
                    <TextField label="Reason" value={forms.memoryGovernanceReason} onChange={(value) => updateForm('memoryGovernanceReason', value)} placeholder="why this memory is no longer valid" />
                    <TextField label="Revoked by" value={forms.memoryGovernanceRevokedBy} onChange={(value) => updateForm('memoryGovernanceRevokedBy', value)} placeholder="owner-1" />
                  </div>
                  <TextField label="Expires at" value={forms.memoryGovernanceExpiresAt} onChange={(value) => updateForm('memoryGovernanceExpiresAt', value)} placeholder="2026-06-30T12:00" />
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" size="sm" disabled={busy === 'memory-governance-save'}>
                      {busy === 'memory-governance-save' ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                      Save governance
                    </Button>
                  </div>
                </form>
                <ItemList
                  empty={forms.activeProjectId ? 'No memory governance records yet.' : 'Select a project to load memory governance.'}
                  items={data.projectMemoryGovernanceItems.map((item) => ({
                    id: item.id,
                    title: item.memoryId,
                    meta: `${item.status} · v${item.version}`,
                    detail: [
                      item.reason ? `reason ${item.reason}` : null,
                      item.revokedBy ? `revoked by ${item.revokedBy}` : null,
                      item.expiresAt ? `expires ${formatTime(item.expiresAt)}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · '),
                    actionLabel: 'Edit',
                    onAction: () => loadMemoryGovernanceIntoEditor(item),
                  }))}
                />
              </div>
            </Panel>

            <Panel icon={<FolderKanban className="size-4 text-muted-foreground" />} title="Durable workflow" description="Inspect workflow leases, heartbeat freshness, and stale recovery for the active project's primary conversation.">
              <div className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="grid gap-2 sm:grid-cols-4">
                  <Metric label="Workflows" value={data.durableWorkflows.length} total={data.durableWorkflows.length} />
                  <Metric label="Running" value={data.durableWorkflows.filter((workflow) => workflow.status === 'running').length} total={data.durableWorkflows.length} />
                  <Metric label="Recovered" value={data.durableWorkflows.filter((workflow) => workflow.status === 'recovered').length} total={data.durableWorkflows.length} />
                  <Metric label="Failed" value={data.durableWorkflows.filter((workflow) => workflow.status === 'failed').length} total={data.durableWorkflows.length} />
                </div>
                <div className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                  <div className="font-medium text-foreground">Conversation</div>
                  <div className="mt-1">
                    {activeProject?.primaryConversationId
                      ? activeProject.primaryConversationId
                      : 'Select a project with a primary conversation to inspect durable workflows.'}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <TextField
                    label="Stale after ms"
                    value={forms.workflowRecoveryStaleAfterMs}
                    onChange={(value) => updateForm('workflowRecoveryStaleAfterMs', value)}
                    placeholder="300000"
                  />
                  <div className="flex items-end">
                    <Button type="button" size="sm" onClick={() => void recoverDurableWorkflows()} disabled={busy?.startsWith('workflow-recover-')}>
                      {busy?.startsWith('workflow-recover-') ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
                      Recover stale
                    </Button>
                  </div>
                </div>
                <ItemList
                  empty={activeProject?.primaryConversationId ? 'No durable workflows recorded for the primary conversation.' : 'Select a project with a primary conversation.'}
                  items={data.durableWorkflows.map((workflow) => ({
                    id: workflow.id,
                    title: workflow.workflowName,
                    meta: `${workflow.status} · v${workflow.version}`,
                    detail: [
                      workflow.runId ? `run ${workflow.runId}` : null,
                      workflow.leaseOwner ? `lease ${workflow.leaseOwner}` : null,
                      workflow.leaseExpiresAt ? `lease until ${formatTime(workflow.leaseExpiresAt)}` : null,
                      workflow.heartbeatAt ? `heartbeat ${formatTime(workflow.heartbeatAt)}` : null,
                      workflow.recoveryCursor > 0 ? `recovery cursor ${workflow.recoveryCursor}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · '),
                  }))}
                />
              </div>
            </Panel>

            <Panel icon={<Boxes className="size-4 text-muted-foreground" />} title="Workflow migration / hot swap" description="Prepare and apply state transfer bundles for the active project's primary conversation.">
              <div className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="grid gap-2 sm:grid-cols-4">
                  <Metric label="Migrations" value={data.workflowMigrations.length} total={data.workflowMigrations.length} />
                  <Metric label="Prepared" value={data.workflowMigrations.filter((migration) => migration.status === 'prepared').length} total={data.workflowMigrations.length} />
                  <Metric label="Applied" value={data.workflowMigrations.filter((migration) => migration.status === 'applied').length} total={data.workflowMigrations.length} />
                  <Metric label="Rolled back" value={data.workflowMigrations.filter((migration) => migration.status === 'rolled_back').length} total={data.workflowMigrations.length} />
                </div>
                <div className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                  <div className="font-medium text-foreground">Conversation</div>
                  <div className="mt-1">
                    {activeProject?.primaryConversationId
                      ? activeProject.primaryConversationId
                      : 'Select a project with a primary conversation to inspect workflow migrations.'}
                  </div>
                </div>
                <form onSubmit={(event) => void handlePrepareWorkflowMigration(event)} className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                  <div className="grid gap-2 md:grid-cols-2">
                    <TextField
                      label="Source run ID"
                      value={forms.workflowMigrationSourceRunId}
                      onChange={(value) => updateForm('workflowMigrationSourceRunId', value)}
                      placeholder="run_source"
                      required
                    />
                    <TextField
                      label="Target workflow name"
                      value={forms.workflowMigrationTargetWorkflowName}
                      onChange={(value) => updateForm('workflowMigrationTargetWorkflowName', value)}
                      placeholder="orchestrator-v2"
                      required
                    />
                  </div>
                  <div className="grid gap-2 md:grid-cols-2">
                    <TextField
                      label="Target run ID"
                      value={forms.workflowMigrationTargetRunId}
                      onChange={(value) => updateForm('workflowMigrationTargetRunId', value)}
                      placeholder="optional apply target run"
                    />
                    <TextField
                      label="Reason"
                      value={forms.workflowMigrationReason}
                      onChange={(value) => updateForm('workflowMigrationReason', value)}
                      placeholder="upgrade to v2"
                      required
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" size="sm" disabled={busy === 'workflow-migration-prepare'}>
                      {busy === 'workflow-migration-prepare' ? <Loader2 className="size-3.5 animate-spin" /> : <Boxes className="size-3.5" />}
                      Prepare / apply migration
                    </Button>
                  </div>
                </form>
                <ItemList
                  empty={activeProject?.primaryConversationId ? 'No workflow migrations recorded for the primary conversation.' : 'Select a project with a primary conversation.'}
                  items={data.workflowMigrations.map((migration) => ({
                    id: migration.id,
                    title: migration.targetWorkflowName,
                    meta: `${migration.status} · ${migration.strategy}`,
                    detail: [
                      migration.sourceRunId ? `source run ${migration.sourceRunId}` : null,
                      migration.targetRunId ? `target run ${migration.targetRunId}` : null,
                      migration.reason ? `reason ${migration.reason}` : null,
                      migration.appliedAt ? `applied ${formatTime(migration.appliedAt)}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · '),
                  }))}
                />
              </div>
            </Panel>

            <Panel icon={<ClipboardCheck className="size-4 text-muted-foreground" />} title="Side effects / compensation" description="Inspect effect ledger entries and compensate recoverable writes from the active project's primary conversation.">
              <div className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="grid gap-2 sm:grid-cols-4">
                  <Metric label="Total" value={data.sideEffects.length} total={data.sideEffects.length} />
                  <Metric label="Pending" value={data.sideEffects.filter((effect) => effect.state === 'pending').length} total={data.sideEffects.length} />
                  <Metric label="Compensated" value={data.sideEffects.filter((effect) => effect.state === 'compensated').length} total={data.sideEffects.length} />
                  <Metric label="Recoverable" value={data.sideEffects.filter((effect) => effect.compensationState === 'ready').length} total={data.sideEffects.length} />
                </div>
                <div className="surface-panel-soft rounded-[18px] p-3 text-xs text-muted-foreground shadow-sm">
                  <div className="font-medium text-foreground">Conversation</div>
                  <div className="mt-1">
                    {activeProject?.primaryConversationId
                      ? activeProject.primaryConversationId
                      : 'Select a project with a primary conversation to inspect side effects.'}
                  </div>
                </div>
                <TextField
                  label="Compensation reason"
                  value={forms.sideEffectRecoveryReason}
                  onChange={(value) => updateForm('sideEffectRecoveryReason', value)}
                  placeholder="manual recovery"
                />
                <ItemList
                  empty={activeProject?.primaryConversationId ? 'No side effects recorded for the primary conversation.' : 'Select a project with a primary conversation.'}
                  items={data.sideEffects.map((effect) => ({
                    id: effect.id,
                    title: effect.subject,
                    meta: `${effect.kind} · ${effect.state} · ${effect.compensationState}`,
                    detail: [
                      effect.agentId ? `agent ${effect.agentId}` : null,
                      effect.compensationKind ? `compensation ${effect.compensationKind}` : null,
                      effect.error ? `error ${effect.error}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · '),
                    actionLabel: effect.compensationState === 'done' ? 'Compensated' : effect.compensationState === 'ready' ? 'Compensate' : undefined,
                    onAction: effect.compensationState === 'ready' ? () => void recoverSideEffect(effect.id) : undefined,
                  }))}
                />
              </div>
            </Panel>

            <Panel icon={<CalendarClock className="size-4 text-muted-foreground" />} title="Automation" description="Scheduled runs, failure status, and retry entrypoints.">
              <form onSubmit={(event) => void handleCreateCronJob(event)} className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="grid gap-2 md:grid-cols-2">
                  <TextField label="Name" value={forms.cronName} onChange={(value) => updateForm('cronName', value)} placeholder="daily-review" required />
                  <TextField label="Schedule" value={forms.cronSchedule} onChange={(value) => updateForm('cronSchedule', value)} placeholder="1 day" required />
                  <TextField label="Agent ID" value={forms.cronAgentId} onChange={(value) => updateForm('cronAgentId', value)} required />
                  <TextField label="Conversation ID" value={forms.cronConversationId} onChange={(value) => updateForm('cronConversationId', value)} required />
                </div>
                <TextAreaField label="Prompt" value={forms.cronPrompt} onChange={(value) => updateForm('cronPrompt', value)} required />
                <Button type="submit" size="sm" className="w-fit" disabled={busy === 'cron'}>
                  {busy === 'cron' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                  Create cron job
                </Button>
              </form>
              <ItemList
                empty="No cron jobs registered."
                items={data.cronJobs.map((job) => ({
                  id: job.id,
                  title: job.name,
                  meta: `${job.lastRunStatus ?? 'never'} · ${job.enabled ? 'enabled' : 'disabled'}`,
                  detail: `schedule ${job.schedule} · last ${formatTime(job.lastRunAt)} · next ${formatTime(job.nextRunAt)}`,
                  actionLabel: 'Retry cron',
                  actionIcon: <RefreshCw className="size-3.5" />,
                  onAction: () => void runAction(`/api/cron-jobs/${job.id}/run`, 'Retry cron'),
                }))}
              />
              <form onSubmit={(event) => void handleCreateWebhook(event)} className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="grid gap-2 md:grid-cols-2">
                  <TextField label="Webhook name" value={forms.webhookName} onChange={(value) => updateForm('webhookName', value)} placeholder="github-pr-opened" required />
                  <TextField label="Path" value={forms.webhookPath} onChange={(value) => updateForm('webhookPath', value)} placeholder="github-pr-opened" required />
                  <TextField label="Secret" value={forms.webhookSecret} onChange={(value) => updateForm('webhookSecret', value)} required />
                  <TextField label="Agent ID" value={forms.webhookAgentId} onChange={(value) => updateForm('webhookAgentId', value)} required />
                  <TextField label="Conversation ID" value={forms.webhookConversationId} onChange={(value) => updateForm('webhookConversationId', value)} required />
                </div>
                <TextAreaField label="Prompt" value={forms.webhookPrompt} onChange={(value) => updateForm('webhookPrompt', value)} required />
                <Button type="submit" size="sm" className="w-fit" disabled={busy === 'webhook'}>
                  {busy === 'webhook' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                  Create webhook
                </Button>
              </form>
              <ItemList
                empty="No webhooks registered."
                items={data.webhookSubscriptions.map((sub) => ({
                  id: sub.id,
                  title: sub.name,
                  meta: sub.enabled ? 'signed' : 'disabled',
                  detail: `/api/webhooks/${sub.path}`,
                }))}
              />
            </Panel>

            <Panel icon={<ClipboardCheck className="size-4 text-muted-foreground" />} title="Review cycles" description="Create reviews, inspect details, and resolve completed cycles.">
              <form onSubmit={(event) => void handleCreateReview(event)} className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="grid gap-2 md:grid-cols-2">
                  <TextField label="Reviewee agent ID" value={forms.reviewAgentId} onChange={(value) => updateForm('reviewAgentId', value)} required />
                  <TextField label="Review conversation ID" value={forms.reviewConversationId} onChange={(value) => updateForm('reviewConversationId', value)} required />
                </div>
                <TextAreaField label="Review prompt" value={forms.reviewPrompt} onChange={(value) => updateForm('reviewPrompt', value)} />
                <Button type="submit" size="sm" className="w-fit" disabled={busy === 'review-create'}>
                  {busy === 'review-create' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                  Create review
                </Button>
              </form>
              <ItemList
                empty="No review cycles recorded."
                items={data.reviewCycles.map((cycle) => ({
                  id: cycle.id,
                  title: `${cycle.revieweeAgentId} · ${cycle.trigger}`,
                  meta: cycle.status,
                  detail: cycle.feedback ?? (cycle.completedAt ? `completed ${formatTime(cycle.completedAt)}` : `created ${formatTime(cycle.createdAt)}`),
                  actionLabel: 'Open review',
                  onAction: () => void openReview(cycle.id),
                  secondaryActionLabel: 'Resolve approved',
                  onSecondaryAction: () => void runAction(`/api/review-cycles/${cycle.id}/resolve`, 'Resolve approved', { resolution: 'approved' }),
                }))}
              />
            </Panel>

            <Panel icon={<Boxes className="size-4 text-muted-foreground" />} title="Runtime providers" description="Current adapter catalog and deployment profile coverage.">
              <ItemList
                empty="No runtime providers registered."
                items={data.runtimeProviders.map((provider) => ({
                  id: provider.adapterName,
                  title: provider.title,
                  meta: `${provider.adapterName} · ${provider.profile}`,
                  detail: `${provider.description} · models: ${provider.modelProviders.join(', ')}${provider.notes.length > 0 ? ` · ${provider.notes.join(' | ')}` : ''}`,
                }))}
              />
            </Panel>

            <Panel icon={<UserRoundCog className="size-4 text-muted-foreground" />} title="Profiles" description="Named operating configurations and validation status.">
              <form onSubmit={(event) => void handleCreateProfile(event)} className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <TextField label="Name" value={forms.profileName} onChange={(value) => updateForm('profileName', value)} placeholder="Operator" required />
                <TextField label="Description" value={forms.profileDescription} onChange={(value) => updateForm('profileDescription', value)} />
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" size="sm" disabled={busy === 'profile'}>
                    {busy === 'profile' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                    Create profile
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={validateProfileConfig}>
                    <CheckCircle2 className="size-3.5" />
                    Check active profile
                  </Button>
                </div>
              </form>
              <ItemList
                empty="No profiles registered."
                items={data.profiles.map((profile) => ({
                  id: profile.id,
                  title: profile.name,
                  meta: profile.isActive ? 'active' : 'inactive',
                }))}
              />
            </Panel>

            <Panel icon={<Bell className="size-4 text-muted-foreground" />} title="Notifications" description="Delivery channels with signature and test-send entrypoints.">
              <form onSubmit={(event) => void handleCreateNotificationChannel(event)} className="grid gap-2 surface-panel-soft rounded-[22px] p-4 shadow-sm">
                <div className="grid gap-2 md:grid-cols-2">
                  <TextField label="Name" value={forms.channelName} onChange={(value) => updateForm('channelName', value)} placeholder="team-webhook" required />
                  <label className="grid gap-1 text-xs font-medium">
                    Type
                    <select value={forms.channelType} onChange={(event) => updateForm('channelType', event.currentTarget.value as NotificationChannelSummary['type'])} className="control-field">
                      <option value="webhook">webhook</option>
                      <option value="email">email</option>
                      <option value="feishu">feishu</option>
                      <option value="telegram">telegram</option>
                    </select>
                  </label>
                </div>
                {forms.channelType === 'webhook' && (
                  <>
                    <TextField
                      label="Webhook URL"
                      value={forms.channelUrl}
                      onChange={(value) => updateForm('channelUrl', value)}
                      placeholder="https://example.com/hook"
                      required
                    />
                    <TextField
                      label="Signing secret"
                      value={forms.channelSecret}
                      onChange={(value) => updateForm('channelSecret', value)}
                      placeholder="optional secret"
                    />
                  </>
                )}
                {forms.channelType === 'feishu' && (
                  <TextField
                    label="Feishu webhook URL"
                    value={forms.channelUrl}
                    onChange={(value) => updateForm('channelUrl', value)}
                    placeholder="https://open.feishu.cn/open-apis/bot/v2/hook/xxx"
                    required
                  />
                )}
                {forms.channelType === 'email' && (
                  <TextField
                    label="Email address"
                    value={forms.channelEmail}
                    onChange={(value) => updateForm('channelEmail', value)}
                    placeholder="team@example.com"
                    required
                  />
                )}
                {forms.channelType === 'telegram' && (
                  <div className="grid gap-2 md:grid-cols-2">
                    <TextField
                      label="Bot token"
                      value={forms.channelTelegramToken}
                      onChange={(value) => updateForm('channelTelegramToken', value)}
                      placeholder="123456:ABC..."
                      required
                    />
                    <TextField
                      label="Chat ID"
                      value={forms.channelTelegramChatId}
                      onChange={(value) => updateForm('channelTelegramChatId', value)}
                      placeholder="-1001234567890"
                      required
                    />
                  </div>
                )}
                <Button type="submit" size="sm" className="w-fit" disabled={busy === 'notification'}>
                  {busy === 'notification' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                  Create channel
                </Button>
              </form>
              <ItemList
                empty="No notification channels registered."
                items={data.notificationChannels.map((channel) => ({
                  id: channel.id,
                  title: channel.name,
                  meta: `${channel.type} · ${channel.hasSecret ? 'signed' : 'unsigned'}`,
                  detail: `${channel.enabled ? 'enabled' : 'disabled'} · ${channel.hasTarget ? 'target configured' : 'missing target'}`,
                  actionLabel: 'Test notification',
                  actionIcon: <Bell className="size-3.5" />,
                  onAction: () => void runAction(`/api/notification-channels/${channel.id}/test`, 'Test notification'),
                }))}
              />
            </Panel>

            <Panel icon={<Boxes className="size-4 text-muted-foreground" />} title="实例" description="查看实例信息，导出当前数据或从备份文件导入实例。">
              <InstancePanel />
            </Panel>
          </div>
        )}
      </div>
      </main>
      </OpsFrame>
    </Suspense>
  )
}

function ManagementOAuthStatus({
  setNotice,
  setError,
}: {
  setNotice: (value: string | null) => void
  setError: (value: string | null) => void
}) {
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    const oauthStatus = searchParams.get('mcp_oauth')
    if (!oauthStatus) return
    const message = searchParams.get('message')
    if (oauthStatus === 'success') {
      setNotice('External MCP browser OAuth connected successfully')
    } else if (oauthStatus === 'error') {
      setError(message ? `External MCP browser OAuth failed: ${message}` : 'External MCP browser OAuth failed')
    }
    router.replace('/management')
  }, [router, searchParams, setError, setNotice])

  return null
}

function Panel({
  id,
  icon,
  title,
  description,
  children,
}: {
  id?: string
  icon: React.ReactNode
  title: string
  description: string
  children: React.ReactNode
}) {
  const [collapsed, setCollapsed] = useState(false)
  return (
    <section
      id={id}
      data-management-surface
      data-ops-surface
      className="surface-panel-soft relative overflow-hidden rounded-[28px] p-4 shadow-sm transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/25 to-transparent" />
      <button type="button" onClick={() => setCollapsed((v) => !v)} className="flex w-full items-start gap-3 text-left">
        <div className="surface-panel-soft mt-0.5 rounded-2xl p-2.5 text-muted-foreground shadow-sm">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <div className="surface-panel inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-300">
            <span className="size-1.5 rounded-full bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.65)]" />
            Ready
          </div>
          <ChevronDown className={cn('size-4 text-muted-foreground transition-transform duration-200', collapsed && '-rotate-90')} />
        </div>
      </button>
      <div className={cn('mt-4 space-y-3 overflow-hidden transition-all duration-200', collapsed ? 'max-h-0 mt-0 opacity-0' : 'max-h-[9999px] opacity-100')}>
        {children}
      </div>
    </section>
  )
}

function Banner({ tone, children }: { tone: 'error' | 'info'; children: React.ReactNode }) {
  const classes =
    tone === 'error'
      ? 'border-destructive/30 bg-destructive/5 text-destructive'
      : 'border-primary/30 bg-primary/5 text-foreground'
  return (
    <div className={`surface-panel rounded-[22px] px-4 py-3 text-sm ${classes}`}>
      <div className="flex items-start gap-3">
        <div className="mt-0.5 size-2.5 rounded-full bg-current/70" />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  )
}

function Metric({ label, value, total }: { label: string; value: number; total: number }) {
  return (
    <div className="surface-panel-soft rounded-[20px] px-3 py-2.5 shadow-sm">
      <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">
        {value}
        <span className="text-sm font-normal text-muted-foreground"> / {total}</span>
      </div>
    </div>
  )
}

function ItemList({
  empty,
  items,
}: {
  empty: string
  items: Array<{
    id: string
    title: string
    meta: string
    detail?: string
    actionLabel?: string
    actionIcon?: React.ReactNode
    onAction?: () => void
    secondaryActionLabel?: string
    secondaryActionIcon?: React.ReactNode
    onSecondaryAction?: () => void
    tertiaryActionLabel?: string
    tertiaryActionIcon?: React.ReactNode
    onTertiaryAction?: () => void
  }>
}) {
  if (items.length === 0) {
    return (
      <div className="surface-panel-soft rounded-[20px] border-dashed px-3 py-6 text-center text-xs text-muted-foreground">
        {empty}
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {items.map((item) => (
        <div key={item.id} className="surface-panel-soft rounded-[20px] px-3 py-2.5 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{item.title}</div>
              {item.detail ? <div className="mt-0.5 truncate text-xs text-muted-foreground">{item.detail}</div> : null}
            </div>
            <span className="shrink-0 rounded-full border border-border/70 bg-background/70 px-1.5 py-0.5 text-[10px] text-muted-foreground">
              {item.meta}
            </span>
          </div>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <code className="min-w-0 truncate text-[10px] text-muted-foreground">{item.id}</code>
            <div className="flex flex-wrap gap-1 sm:justify-end">
              {item.actionLabel && item.onAction ? (
                <Button type="button" variant="outline" size="sm" onClick={item.onAction}>
                  {item.actionIcon}
                  {item.actionLabel}
                </Button>
              ) : null}
              {item.secondaryActionLabel && item.onSecondaryAction ? (
                <Button type="button" variant="outline" size="sm" onClick={item.onSecondaryAction}>
                  {item.secondaryActionIcon}
                  {item.secondaryActionLabel}
                </Button>
              ) : null}
              {item.tertiaryActionLabel && item.onTertiaryAction ? (
                <Button type="button" variant="outline" size="sm" onClick={item.onTertiaryAction}>
                  {item.tertiaryActionIcon}
                  {item.tertiaryActionLabel}
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
  required,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  required?: boolean
}) {
  return (
    <label className="grid gap-1 text-xs font-medium">
      {label}
      <Input
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        placeholder={placeholder}
        required={required}
        className="control-field font-normal"
      />
    </label>
  )
}

function TextAreaField({
  label,
  value,
  onChange,
  required,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
}) {
  return (
    <label className="grid gap-1 text-xs font-medium">
      {label}
      <textarea
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        required={required}
        className="control-area font-normal"
      />
    </label>
  )
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  const payload = (await response.json().catch(() => ({}))) as T
  if (!response.ok) {
    const error = typeof payload === 'object' && payload && 'error' in payload ? String(payload.error) : response.statusText
    throw new Error(`${url}: ${error}`)
  }
  return payload
}

async function postJson(url: string, body: unknown): Promise<unknown> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const payload = (await response.json().catch(() => ({}))) as { error?: string }
  if (!response.ok) {
    throw new Error(payload.error ? `${url}: ${payload.error}` : `${url}: ${response.statusText}`)
  }
  return payload
}

async function deleteJson(url: string): Promise<unknown> {
  const response = await fetch(url, { method: 'DELETE' })
  const payload = (await response.json().catch(() => ({}))) as { error?: string }
  if (!response.ok) {
    throw new Error(payload.error ? `${url}: ${payload.error}` : `${url}: ${response.statusText}`)
  }
  return payload
}

function splitList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function splitLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function formatTime(value: number | null): string {
  if (!value) return 'not scheduled'
  return new Date(value).toLocaleString()
}
