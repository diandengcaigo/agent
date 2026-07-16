import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { FederationPartnerSummary } from '@/server/v8/federation'
import { listFederationPartners } from '@/server/v8/federation'
import { getCommercializationView, type CommercializationView } from '@/server/v8/commercialization'
import { listProjectWorkspaceItems, type ProjectWorkspaceListItem } from '@/server/project-workspace'
import {
  getFederatedExecutionSnapshot,
  type FederatedEvidenceEntry,
  type FederatedExecutionEntry,
  type FederatedExecutionSnapshot,
} from '@/server/v9/federated-execution'

export type CostBoundaryRole = 'viewer' | 'member' | 'admin' | 'owner'
export type CostBoundaryBindingStatus = 'bound' | 'review_required'
export type CostBoundaryBudgetCheckStatus = 'accepted' | 'rejected' | 'review_required'
export type CostBoundaryAttributionStatus = 'verified' | 'review_required'
export type CostBoundaryMeasurementStatus = 'consistent' | 'review_required'
export type CostBoundaryDisputeStatus = 'traceable' | 'review_required'

export interface CostBoundaryScope {
  organizationId: string
  role: CostBoundaryRole
}

export interface CostBoundaryQuery {
  query?: string
  projectId?: string
  executionId?: string
  usageEventId?: string
  budgetId?: string
  attributionId?: string
  lineageId?: string
}

export interface CostBoundaryUsageEvent {
  id: string
  executionId: string
  bindingKey: string
  projectId: string
  projectName: string
  taskId: string
  approvalId: string | null
  callerOrganizationId: string
  providerOrganizationId: string
  providerPartnerLabel: string
  partnerId: string | null
  capabilityId: string | null
  capabilityVersion: string | null
  bindingStatus: CostBoundaryBindingStatus
  bindingIssues: string[]
  bindingEvidenceRef: string
  budgetCheckStatus: CostBoundaryBudgetCheckStatus
  budgetCheckReason: string
  budgetLimitMicros: number | null
  budgetUsedMicros: number | null
  budgetRemainingMicros: number | null
  measurementStatus: CostBoundaryMeasurementStatus
  measurementIssues: string[]
  quantity: number
  unit: string
  budgetDecisionId: string | null
  evidenceRef: string
  createdAt: number
  summary: string
}

export interface CostBoundaryBudgetDecision {
  id: string
  budgetId: string
  projectId: string
  projectName: string
  decision: 'within_budget' | 'near_budget' | 'blocked_by_policy'
  budgetLimitMicros: number
  budgetUsedMicros: number
  budgetRemainingMicros: number
  budgetCheckStatus: CostBoundaryBudgetCheckStatus
  rejectionReason: string | null
  measurementStatus: CostBoundaryMeasurementStatus
  measurementIssues: string[]
  limitDisplay: string
  usedDisplay: string
  usagePercent: number
  recordedAmountMicros: number
  ruleRef: string
  createdAt: number
  summary: string
}

export interface CostBoundaryAttribution {
  id: string
  costId: string
  usageEventId: string | null
  executionId: string | null
  projectId: string
  projectName: string
  callerOrganizationId: string
  providerOrganizationId: string
  partnerId: string | null
  providerPartnerLabel: string
  capabilityId: string | null
  capabilityVersion: string | null
  attributionStatus: CostBoundaryAttributionStatus
  validationIssues: string[]
  amountMicros: number
  currency: string
  attributionRule: string
  calculationRuleRef: string
  calculationEvidenceRef: string
  measurementStatus: CostBoundaryMeasurementStatus
  measurementIssues: string[]
  budgetDecisionId: string | null
  evidenceRef: string | null
  createdAt: number
  summary: string
}

export interface CostBoundaryLineage {
  id: string
  usageEventId: string | null
  executionId: string | null
  budgetDecisionId: string | null
  attributionId: string | null
  projectId: string
  projectName: string
  chainRefs: string[]
  artifactRefs: string[]
  evidenceRefs: string[]
  auditRefs: string[]
  disputeIssues: string[]
  disputeStatus: CostBoundaryDisputeStatus
  createdAt: number
  summary: string
}

export interface CostBoundarySnapshot {
  scope: CostBoundaryScope
  query: string
  projects: ProjectWorkspaceListItem[]
  selectedProject: ProjectWorkspaceListItem | null
  summary: {
    projectCount: number
    executionCount: number
    usageEventCount: number
    budgetDecisionCount: number
    attributionCount: number
    lineageCount: number
    totalUsageQuantity: number
    totalCostMicros: number
    totalBudgetLimitMicros: number
    totalBudgetUsedMicros: number
    totalBudgetRemainingMicros: number
  }
  usageEvents: CostBoundaryUsageEvent[]
  budgetDecisions: CostBoundaryBudgetDecision[]
  costAttributions: CostBoundaryAttribution[]
  lineage: CostBoundaryLineage[]
  selectedUsageEvent: CostBoundaryUsageEvent | null
  selectedBudgetDecision: CostBoundaryBudgetDecision | null
  selectedCostAttribution: CostBoundaryAttribution | null
  selectedLineage: CostBoundaryLineage | null
  references: {
    projectSources: string[]
    executionSources: string[]
    commercializationSources: string[]
    costSources: string[]
    budgetSources: string[]
    evidenceSources: string[]
    lineageSources: string[]
  }
}

export async function getCostBoundarySnapshot(
  scope: CostBoundaryScope,
  query: CostBoundaryQuery = {},
): Promise<CostBoundarySnapshot> {
  const queryText = normalizeQuery(query.query)
  const projects = (await listProjectWorkspaceItems()).filter((item) => item.project.ownerId === scope.organizationId)
  const selectedProject = chooseProject(projects, query.projectId)

  if (!selectedProject) {
    return buildEmptySnapshot(scope, queryText, projects)
  }

  const [executionSnapshot, commercialization, approvals, partners] = await Promise.all([
    getFederatedExecutionSnapshot(scope, { query: queryText }),
    getCommercializationView({
      organizationId: scope.organizationId,
      projectId: selectedProject.project.id,
      role: scope.role,
    }),
    listProjectApprovals(selectedProject.project.id),
    listFederationPartners(scope),
  ])

  return buildCostBoundarySnapshot({
    scope,
    query: queryText,
    projects,
    selectedProject,
    executionSnapshot,
    commercialization,
    approvals,
    partners: partners.partners,
    selection: {
      executionId: query.executionId,
      usageEventId: query.usageEventId,
      budgetId: query.budgetId,
      attributionId: query.attributionId,
      lineageId: query.lineageId,
    },
  })
}

export function buildCostBoundarySnapshot(input: {
  scope: CostBoundaryScope
  query: string
  projects: ProjectWorkspaceListItem[]
  selectedProject: ProjectWorkspaceListItem
  executionSnapshot: FederatedExecutionSnapshot
  commercialization: CommercializationView
  approvals: Array<{
    id: string
    projectId: string
    taskId: string | null
    request: Record<string, unknown>
    status: string
    decisionReason: string | null
    resolvedBy: string | null
    createdAt: number
    resolvedAt: number | null
  }>
  partners: FederationPartnerSummary[]
  selection: {
    executionId?: string
    usageEventId?: string
    budgetId?: string
    attributionId?: string
    lineageId?: string
  }
}): CostBoundarySnapshot {
  const projectExecutions = input.executionSnapshot.executions.filter((execution) => execution.projectId === input.selectedProject.project.id)
  const projectEvidence = input.executionSnapshot.evidence.filter((entry) => entry.projectId === input.selectedProject.project.id)
  const projectArtifacts = input.executionSnapshot.artifacts.filter((entry) => entry.projectId === input.selectedProject.project.id)
  const projectApprovals = input.approvals.filter((approval) => approval.projectId === input.selectedProject.project.id)

  const approvalByTaskId = new Map(
    projectApprovals
      .filter((approval) => approval.taskId)
      .map((approval) => [approval.taskId as string, approval]),
  )

  const partnerByKey = buildPartnerIndex(input.partners)
  const budgetDecisions = buildBudgetDecisions({
    selectedProject: input.selectedProject,
    commercialization: input.commercialization,
  })

  const usageEvents = buildUsageEvents({
    scope: input.scope,
    selectedProject: input.selectedProject,
    executions: filterExecutionsByQuery(projectExecutions, input.query),
    evidence: projectEvidence,
    approvals: approvalByTaskId,
    partners: partnerByKey,
    budgetDecision: budgetDecisions[0] ?? null,
  })

  const costAttributions = buildCostAttributions({
    scope: input.scope,
    selectedProject: input.selectedProject,
    commercialization: input.commercialization,
    usageEvents,
    partners: partnerByKey,
  })

  const lineage = buildLineage({
    selectedProject: input.selectedProject,
    usageEvents,
    budgetDecisions,
    costAttributions,
    evidence: projectEvidence,
    artifacts: projectArtifacts,
    commercialization: input.commercialization,
  })

  const selectedUsageEvent =
    byId(usageEvents, input.selection.usageEventId) ??
    byId(usageEvents, input.selection.executionId ? `usage:${input.selection.executionId}` : undefined) ??
    usageEvents[0] ??
    null

  const selectedBudgetDecision =
    budgetDecisions.find((item) => item.id === input.selection.budgetId || item.budgetId === input.selection.budgetId) ??
    budgetDecisions[0] ??
    null

  const selectedCostAttribution =
    costAttributions.find((item) => item.id === input.selection.attributionId || item.costId === input.selection.attributionId) ??
    costAttributions[0] ??
    null

  const selectedLineage =
    byId(lineage, input.selection.lineageId) ??
    lineage[0] ??
    null

  const summary = {
    projectCount: input.projects.length,
    executionCount: projectExecutions.length,
    usageEventCount: usageEvents.length,
    budgetDecisionCount: budgetDecisions.length,
    attributionCount: costAttributions.length,
    lineageCount: lineage.length,
    totalUsageQuantity: usageEvents.reduce((sum, item) => sum + item.quantity, 0),
    totalCostMicros: costAttributions.reduce((sum, item) => sum + item.amountMicros, 0),
    totalBudgetLimitMicros: budgetDecisions.reduce((sum, item) => sum + parseDisplayMicros(item.limitDisplay), 0),
    totalBudgetUsedMicros: budgetDecisions.reduce((sum, item) => sum + item.recordedAmountMicros, 0),
    totalBudgetRemainingMicros: budgetDecisions.reduce(
      (sum, item) => sum + Math.max(0, parseDisplayMicros(item.limitDisplay) - item.recordedAmountMicros),
      0,
    ),
  }

  return {
    scope: input.scope,
    query: input.query,
    projects: input.projects,
    selectedProject: input.selectedProject,
    summary,
    usageEvents,
    budgetDecisions,
    costAttributions,
    lineage,
    selectedUsageEvent,
    selectedBudgetDecision,
    selectedCostAttribution,
    selectedLineage,
    references: {
      projectSources: ['src/server/project-workspace.ts', 'src/db/schema.ts#projects'],
      executionSources: ['src/server/v9/federated-execution/federated-execution-service.ts', 'src/db/schema.ts#project_approvals'],
      commercializationSources: ['src/server/v8/commercialization/commercialization-service.ts', 'src/server/billing/billing-ledger-service.ts'],
      costSources: ['src/server/billing/billing-ledger-service.ts', 'src/server/billing/cost-attribution-v2.ts'],
      budgetSources: ['src/server/billing/billing-ledger-service.ts', 'src/server/billing/budget-guard.ts'],
      evidenceSources: ['src/server/v9/federated-execution/federated-execution-service.ts', 'src/db/schema.ts#artifact_provenance', 'src/db/schema.ts#task_events'],
      lineageSources: ['src/server/v8/commercialization/commercialization-service.ts', 'src/server/audit-service.ts'],
    },
  }
}

function buildEmptySnapshot(scope: CostBoundaryScope, query: string, projects: ProjectWorkspaceListItem[]): CostBoundarySnapshot {
  return {
    scope,
    query,
    projects,
    selectedProject: null,
    summary: {
      projectCount: projects.length,
      executionCount: 0,
      usageEventCount: 0,
      budgetDecisionCount: 0,
      attributionCount: 0,
      lineageCount: 0,
      totalUsageQuantity: 0,
      totalCostMicros: 0,
      totalBudgetLimitMicros: 0,
      totalBudgetUsedMicros: 0,
      totalBudgetRemainingMicros: 0,
    },
    usageEvents: [],
    budgetDecisions: [],
    costAttributions: [],
    lineage: [],
    selectedUsageEvent: null,
    selectedBudgetDecision: null,
    selectedCostAttribution: null,
    selectedLineage: null,
    references: {
      projectSources: ['src/server/project-workspace.ts'],
      executionSources: ['src/server/v9/federated-execution/federated-execution-service.ts'],
      commercializationSources: ['src/server/v8/commercialization/commercialization-service.ts'],
      costSources: ['src/server/billing/billing-ledger-service.ts'],
      budgetSources: ['src/server/billing/billing-ledger-service.ts'],
      evidenceSources: ['src/server/v9/federated-execution/federated-execution-service.ts'],
      lineageSources: ['src/server/audit-service.ts'],
    },
  }
}

function buildUsageEvents(input: {
  scope: CostBoundaryScope
  selectedProject: ProjectWorkspaceListItem
  executions: FederatedExecutionEntry[]
  evidence: FederatedEvidenceEntry[]
  approvals: Map<string, { id: string; request: Record<string, unknown>; createdAt: number; taskId: string | null }>
  partners: Map<string, FederationPartnerSummary>
  budgetDecision: CostBoundaryBudgetDecision | null
}): CostBoundaryUsageEvent[] {
  return input.executions.map((execution, index) => {
    const approval = input.approvals.get(execution.taskId)
    const evidenceRef = selectEvidenceRef(input.evidence, execution)
    const partnerId = resolvePartnerId(input.partners, execution.providerOrganizationId, execution.providerPartnerLabel)
    const capabilityId = readStringField(approval?.request ?? {}, ['approvedCapabilityId', 'capabilityId'])
    const capabilityVersion = readStringField(approval?.request ?? {}, ['approvedCapabilityVersion', 'capabilityVersion'])
    const binding = evaluateUsageBinding({
      scope: input.scope,
      execution,
      approval,
      partnerId,
      capabilityId,
      capabilityVersion,
    })
    const budgetDecision = input.budgetDecision
    const measurement = evaluateUsageMeasurement({
      binding,
      budgetDecision,
    })
    return {
      id: `usage:${execution.id}`,
      executionId: execution.id,
      bindingKey: `usage:${execution.id}`,
      projectId: input.selectedProject.project.id,
      projectName: input.selectedProject.project.name,
      taskId: execution.taskId,
      approvalId: approval?.id ?? null,
      callerOrganizationId: input.scope.organizationId,
      providerOrganizationId: execution.providerOrganizationId,
      providerPartnerLabel: execution.providerPartnerLabel,
      partnerId,
      capabilityId,
      capabilityVersion,
      bindingStatus: binding.status,
      bindingIssues: binding.issues,
      bindingEvidenceRef: binding.evidenceRef,
      budgetCheckStatus: budgetDecision
        ? budgetDecision.budgetCheckStatus === 'rejected'
          ? 'rejected'
          : 'accepted'
        : 'review_required',
      budgetCheckReason: budgetDecision
        ? budgetDecision.rejectionReason ?? budgetDecision.summary
        : 'No budget decision available for this project',
      budgetLimitMicros: budgetDecision?.budgetLimitMicros ?? null,
      budgetUsedMicros: budgetDecision?.budgetUsedMicros ?? null,
      budgetRemainingMicros: budgetDecision?.budgetRemainingMicros ?? null,
      measurementStatus: measurement.status,
      measurementIssues: measurement.issues,
      quantity: Math.max(1, execution.artifactCount + execution.evidenceCount + 1),
      unit: 'execution_units',
      budgetDecisionId: budgetDecision ? budgetDecision.id : null,
      evidenceRef,
      createdAt: execution.updatedAt,
      summary: summarizeUsageEvent(execution, approval?.id ?? null, capabilityId, capabilityVersion, index, binding.status),
    }
  })
}

function buildBudgetDecisions(input: {
  selectedProject: ProjectWorkspaceListItem
  commercialization: CommercializationView
}): CostBoundaryBudgetDecision[] {
  return input.commercialization.budgets.budgets.map((budget) => {
    const recordedAmountMicros = parseDisplayMicros(budget.usedDisplay)
    const budgetLimitMicros = parseDisplayMicros(budget.limitDisplay)
    const budgetRemainingMicros = Math.max(0, budgetLimitMicros - recordedAmountMicros)
    const decision =
      !budget.enabled || recordedAmountMicros >= parseDisplayMicros(budget.limitDisplay)
        ? 'blocked_by_policy'
        : budget.usagePercent >= 80
          ? 'near_budget'
          : 'within_budget'
    const budgetCheckStatus: CostBoundaryBudgetCheckStatus = decision === 'blocked_by_policy' ? 'rejected' : 'accepted'
    const rejectionReason =
      decision === 'blocked_by_policy'
        ? budget.enabled
          ? 'Budget limit exhausted'
          : 'Budget is disabled'
        : null
    const measurementStatus: CostBoundaryMeasurementStatus = budgetCheckStatus === 'rejected' ? 'review_required' : 'consistent'
    const measurementIssues = rejectionReason ? [rejectionReason] : []

    return {
      id: `budget-decision:${budget.id}`,
      budgetId: budget.id,
      projectId: input.selectedProject.project.id,
      projectName: input.selectedProject.project.name,
      decision,
      budgetLimitMicros,
      budgetUsedMicros: recordedAmountMicros,
      budgetRemainingMicros,
      budgetCheckStatus,
      rejectionReason,
      measurementStatus,
      measurementIssues,
      limitDisplay: budget.limitDisplay,
      usedDisplay: budget.usedDisplay,
      usagePercent: budget.usagePercent,
      recordedAmountMicros,
      ruleRef: `commercialization:${input.selectedProject.project.ownerId}:${input.selectedProject.project.id}:budget:${budget.id}`,
      createdAt: input.selectedProject.latestEventAt ?? input.selectedProject.project.updatedAt,
      summary: `${budget.name} · ${decision.replaceAll('_', ' ')}`,
    }
  })
}

function buildCostAttributions(input: {
  scope: CostBoundaryScope
  selectedProject: ProjectWorkspaceListItem
  commercialization: CommercializationView
  usageEvents: CostBoundaryUsageEvent[]
  partners: Map<string, FederationPartnerSummary>
}): CostBoundaryAttribution[] {
  const sortedCosts = [...input.commercialization.costs.costs].sort((a, b) => b.timestamp - a.timestamp)
  return sortedCosts.map((cost, index) => {
    const usageEvent = input.usageEvents[index] ?? input.usageEvents[0] ?? null
    const partnerId = usageEvent?.partnerId ?? resolvePartnerId(input.partners, usageEvent?.providerOrganizationId ?? '', usageEvent?.providerPartnerLabel ?? '')
    const validation = evaluateAttributionValidation({ usageEvent, costMicros: cost.costMicros, costId: cost.id })
    const measurementStatus: CostBoundaryMeasurementStatus = validation.status === 'verified' ? 'consistent' : 'review_required'
    return {
      id: `attribution:${cost.id}`,
      costId: cost.id,
      usageEventId: usageEvent?.id ?? null,
      executionId: usageEvent?.executionId ?? null,
      projectId: input.selectedProject.project.id,
      projectName: input.selectedProject.project.name,
      callerOrganizationId: input.scope.organizationId,
      providerOrganizationId: usageEvent?.providerOrganizationId ?? input.selectedProject.project.ownerId,
      partnerId,
      providerPartnerLabel: usageEvent?.providerPartnerLabel ?? 'UNDECLARED',
      capabilityId: usageEvent?.capabilityId ?? null,
      capabilityVersion: usageEvent?.capabilityVersion ?? null,
      attributionStatus: validation.status,
      validationIssues: validation.issues,
      amountMicros: cost.costMicros,
      currency: cost.currency,
      attributionRule: 'project-bound -> execution-bound -> partner-bound -> capability-bound',
      calculationRuleRef: `commercialization:${input.selectedProject.project.ownerId}:${input.selectedProject.project.id}:cost:${cost.id}`,
      calculationEvidenceRef: validation.evidenceRef,
      measurementStatus,
      measurementIssues: validation.issues,
      budgetDecisionId: usageEvent?.budgetDecisionId ?? null,
      evidenceRef: usageEvent?.evidenceRef ?? null,
      createdAt: cost.timestamp,
      summary: `${cost.provider} · ${cost.model} · ${cost.costMicros} micros · ${validation.status}`,
    }
  })
}

function buildLineage(input: {
  selectedProject: ProjectWorkspaceListItem
  usageEvents: CostBoundaryUsageEvent[]
  budgetDecisions: CostBoundaryBudgetDecision[]
  costAttributions: CostBoundaryAttribution[]
  evidence: FederatedEvidenceEntry[]
  artifacts: FederatedExecutionSnapshot['artifacts']
  commercialization: CommercializationView
}): CostBoundaryLineage[] {
  const evidenceByExecutionId = new Map<string, FederatedEvidenceEntry[]>()
  for (const item of input.evidence) {
    const list = evidenceByExecutionId.get(item.executionId ?? item.taskId ?? item.projectId) ?? []
    list.push(item)
    evidenceByExecutionId.set(item.executionId ?? item.taskId ?? item.projectId, list)
  }

  return input.usageEvents.map((usageEvent) => {
    const budgetDecision = input.budgetDecisions.find((item) => item.id === usageEvent.budgetDecisionId)
    const costAttribution = input.costAttributions.find((item) => item.usageEventId === usageEvent.id) ?? null
    const evidenceEntries = [
      ...(evidenceByExecutionId.get(usageEvent.executionId) ?? []),
      ...(evidenceByExecutionId.get(usageEvent.taskId) ?? []),
      ...(evidenceByExecutionId.get(input.selectedProject.project.id) ?? []),
    ]
    const artifactRefs = input.artifacts
      .filter((artifact) => artifact.projectId === input.selectedProject.project.id)
      .slice(0, 3)
      .map((artifact) => artifact.id)
    const evidenceRefs = evidenceEntries.slice(0, 4).map((entry) => entry.sourceReference)
    const auditRefs = input.commercialization.lineage
      .filter((entry) => entry.kind === 'audit')
      .slice(0, 4)
      .map((entry) => `audit:${entry.id}`)
    if (auditRefs.length === 0 && usageEvent.budgetDecisionId) {
      auditRefs.push(`budget:${usageEvent.budgetDecisionId}`)
    }
    if (auditRefs.length === 0 && costAttribution?.id) {
      auditRefs.push(`cost:${costAttribution.id}`)
    }
    const disputeIssues = [
      ...(usageEvent.measurementIssues.length > 0 ? usageEvent.measurementIssues.map((issue) => `usage: ${issue}`) : []),
      ...(budgetDecision?.measurementIssues ?? []).map((issue) => `budget: ${issue}`),
      ...(costAttribution?.measurementIssues ?? []).map((issue) => `attribution: ${issue}`),
    ]
    const chainRefs = [
      `usage:${usageEvent.id}`,
      usageEvent.executionId ? `execution:${usageEvent.executionId}` : null,
      usageEvent.budgetDecisionId ?? null,
      costAttribution?.id ?? null,
      ...auditRefs,
      ...artifactRefs.map((artifactId) => `artifact:${artifactId}`),
      ...evidenceRefs,
    ].filter((value): value is string => Boolean(value))
    return {
      id: `lineage:${usageEvent.id}`,
      usageEventId: usageEvent.id,
      executionId: usageEvent.executionId,
      budgetDecisionId: usageEvent.budgetDecisionId,
      attributionId: costAttribution?.id ?? null,
      projectId: input.selectedProject.project.id,
      projectName: input.selectedProject.project.name,
      chainRefs,
      artifactRefs,
      evidenceRefs,
      auditRefs,
      disputeIssues,
      disputeStatus: disputeIssues.length > 0 ? 'review_required' : 'traceable',
      createdAt: Math.max(
        usageEvent.createdAt,
        costAttribution?.createdAt ?? usageEvent.createdAt,
        budgetDecision?.createdAt ?? usageEvent.createdAt,
      ),
      summary: `${usageEvent.executionId} · ${evidenceRefs.length} evidence refs · ${chainRefs.length} chain refs · ${disputeIssues.length > 0 ? 'review required' : 'traceable'}`,
    }
  })
}

function selectEvidenceRef(evidence: FederatedEvidenceEntry[], execution: FederatedExecutionEntry): string {
  const matchingEntry =
    evidence.find((item) => item.executionId === execution.id) ??
    evidence.find((item) => item.taskId === execution.taskId) ??
    evidence.find((item) => item.projectId === execution.projectId)
  return matchingEntry?.sourceReference ?? `execution:${execution.id}`
}

function buildPartnerIndex(partners: FederationPartnerSummary[]): Map<string, FederationPartnerSummary> {
  const index = new Map<string, FederationPartnerSummary>()
  for (const partner of partners) {
    index.set(partner.id, partner)
    index.set(partner.name.toLowerCase(), partner)
    index.set(partner.organizationId.toLowerCase(), partner)
  }
  return index
}

function resolvePartnerId(
  partners: Map<string, FederationPartnerSummary>,
  providerOrganizationId: string,
  providerPartnerLabel: string,
): string | null {
  return (
    partners.get(providerOrganizationId.toLowerCase())?.id ??
    partners.get(providerPartnerLabel.toLowerCase())?.id ??
    null
  )
}

function filterExecutionsByQuery(executions: FederatedExecutionEntry[], query: string): FederatedExecutionEntry[] {
  if (!query) return executions
  return executions.filter((execution) =>
    [
      execution.id,
      execution.projectName,
      execution.taskTitle,
      execution.summary,
      execution.providerOrganizationId,
      execution.providerPartnerLabel,
      execution.executionStatus,
      execution.approvalStatus,
    ].some((value) => typeof value === 'string' && value.toLowerCase().includes(query)),
  )
}

function chooseProject(projects: ProjectWorkspaceListItem[], projectId?: string): ProjectWorkspaceListItem | null {
  if (projectId) {
    const matched = projects.find((item) => item.project.id === projectId)
    if (matched) return matched
  }
  return projects[0] ?? null
}

function normalizeQuery(query?: string): string {
  return query?.trim().toLowerCase() ?? ''
}

async function listProjectApprovals(projectId: string) {
  return db.query.projectApprovals.findMany({
    where: eq(schema.projectApprovals.projectId, projectId),
    orderBy: [desc(schema.projectApprovals.createdAt)],
  })
}

function parseDisplayMicros(value: string): number {
  const numeric = Number.parseFloat(value.replace(/[^0-9.-]/g, ''))
  return Number.isFinite(numeric) ? Math.round(numeric * 1_000_000) : 0
}

function readStringField(record: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return null
}

function summarizeUsageEvent(
  execution: FederatedExecutionEntry,
  approvalId: string | null,
  capabilityId: string | null,
  capabilityVersion: string | null,
  index: number,
  bindingStatus: CostBoundaryBindingStatus,
): string {
  const approvalText = approvalId ? `approval ${approvalId}` : 'approval undeclared'
  const capabilityText = capabilityId ? `${capabilityId}@${capabilityVersion ?? 'unknown'}` : 'capability undeclared'
  return `${index + 1}. ${execution.taskTitle} · ${execution.providerPartnerLabel} · ${approvalText} · ${capabilityText} · ${bindingStatus}`
}

function byId<T extends { id: string }>(items: T[], id?: string): T | null {
  if (!id) return null
  return items.find((item) => item.id === id) ?? null
}

function evaluateUsageBinding(input: {
  scope: CostBoundaryScope
  execution: FederatedExecutionEntry
  approval: { id: string; request: Record<string, unknown>; createdAt: number; taskId: string | null } | undefined
  partnerId: string | null
  capabilityId: string | null
  capabilityVersion: string | null
}): {
  status: CostBoundaryBindingStatus
  issues: string[]
  evidenceRef: string
} {
  const request = input.approval?.request ?? {}
  const callerOrganizationId = readStringField(request, ['callerOrganizationId', 'organizationId', 'orgId']) ?? input.scope.organizationId
  const providerOrganizationId = readStringField(request, ['providerOrganizationId', 'providerOrganization', 'organizationId']) ?? input.execution.providerOrganizationId
  const providerPartnerLabel = readStringField(request, ['providerPartnerLabel', 'providerPartnerName', 'partnerLabel']) ?? input.execution.providerPartnerLabel
  const approvedCapabilityId = readStringField(request, ['approvedCapabilityId', 'capabilityId'])
  const approvedCapabilityVersion = readStringField(request, ['approvedCapabilityVersion', 'capabilityVersion'])

  const issues: string[] = []
  if (callerOrganizationId !== input.scope.organizationId) {
    issues.push(`caller organization mismatch: ${callerOrganizationId} != ${input.scope.organizationId}`)
  }
  if (providerOrganizationId !== input.execution.providerOrganizationId) {
    issues.push(`provider organization mismatch: ${providerOrganizationId} != ${input.execution.providerOrganizationId}`)
  }
  if (providerPartnerLabel !== input.execution.providerPartnerLabel) {
    issues.push(`partner label mismatch: ${providerPartnerLabel} != ${input.execution.providerPartnerLabel}`)
  }
  if (approvedCapabilityId && input.capabilityId && approvedCapabilityId !== input.capabilityId) {
    issues.push(`capability mismatch: ${approvedCapabilityId} != ${input.capabilityId}`)
  }
  if (approvedCapabilityVersion && input.capabilityVersion && approvedCapabilityVersion !== input.capabilityVersion) {
    issues.push(`capability version mismatch: ${approvedCapabilityVersion} != ${input.capabilityVersion}`)
  }
  if (!input.partnerId) {
    issues.push('partner identity unresolved')
  }
  if (!approvedCapabilityId) {
    issues.push('approved capability undeclared')
  }

  return {
    status: issues.length > 0 ? 'review_required' : 'bound',
    issues,
    evidenceRef: input.approval ? `approval:${input.approval.id}|execution:${input.execution.id}` : `execution:${input.execution.id}`,
  }
}

function evaluateAttributionValidation(input: {
  usageEvent: CostBoundaryUsageEvent | null
  costMicros: number
  costId: string
}): {
  status: CostBoundaryAttributionStatus
  issues: string[]
  evidenceRef: string
} {
  const issues: string[] = []
  if (!input.usageEvent) {
    issues.push('usage event missing')
  } else {
    if (input.usageEvent.bindingStatus !== 'bound') {
      issues.push('usage binding not fully verified')
    }
    if (input.usageEvent.budgetCheckStatus === 'rejected') {
      issues.push('budget check rejected')
    }
    if (!input.usageEvent.partnerId) {
      issues.push('partner unresolved')
    }
    if (!input.usageEvent.capabilityId) {
      issues.push('capability unresolved')
    }
  }

  return {
    status: issues.length > 0 ? 'review_required' : 'verified',
    issues,
    evidenceRef: input.usageEvent
      ? `cost:${input.costId}|usage:${input.usageEvent.id}|amount:${input.costMicros}`
      : `cost:${input.costId}|amount:${input.costMicros}`,
  }
}

function evaluateUsageMeasurement(input: {
  binding: {
    status: CostBoundaryBindingStatus
    issues: string[]
  }
  budgetDecision: CostBoundaryBudgetDecision | null
}): {
  status: CostBoundaryMeasurementStatus
  issues: string[]
} {
  const issues = [...input.binding.issues.map((issue) => `binding: ${issue}`)]
  if (input.binding.status !== 'bound') {
    issues.push('binding requires review')
  }
  if (!input.budgetDecision) {
    issues.push('budget decision missing')
  } else if (input.budgetDecision.budgetCheckStatus === 'rejected') {
    issues.push(input.budgetDecision.rejectionReason ?? 'budget rejected')
  }
  return {
    status: issues.length > 0 ? 'review_required' : 'consistent',
    issues,
  }
}
