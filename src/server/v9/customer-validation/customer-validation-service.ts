import { getCommercializationView } from '@/server/v8/commercialization'
import type { FederationPartnerSummary, FederationPartnerView } from '@/server/v8/federation'
import { getFederationPartnerView, listFederationPartners } from '@/server/v8/federation'
import { getFederatedExecutionSnapshot, type FederatedExecutionSnapshot } from '@/server/v9/federated-execution'
import { listProjectWorkspaceItems, type ProjectWorkspaceListItem } from '@/server/project-workspace'

export type CustomerValidationRole = 'viewer' | 'member' | 'admin' | 'owner'
export type CustomerValidationExceptionState =
  | 'none'
  | 'rejected_validation'
  | 'stale_evidence'
  | 'revoked_partner'
  | 'capability_unavailable'
  | 'disputed_usage'
  | 'suspended_partner'
  | 'validation_expired'
  | 'partner_downgrade'
  | 'capability_regression'
  | 'evidence_conflict'
  | 'missing_lineage'

export interface CustomerValidationScope {
  organizationId: string
  role: CustomerValidationRole
}

export interface CustomerValidationQuery {
  query?: string
  projectId?: string
  partnerId?: string
  validationRecordId?: string
  feedbackId?: string
  signalId?: string
}

export interface CustomerValidationRecord {
  id: string
  projectId: string
  projectName: string
  partnerId: string | null
  partnerName: string
  validationState: 'ready' | 'review_required' | 'blocked'
  partnerFeedbackStatus: string
  capabilityAdoptionSignal: 'adopted' | 'watch' | 'blocked'
  evidenceReviewStatus: 'traceable' | 'review_required' | 'blocked'
  exceptionState: CustomerValidationExceptionState
  costUsageStatus: 'aligned' | 'review_required' | 'blocked'
  renewalSignal: 'renew' | 'monitor' | 'block'
  networkOperationsStatus: 'healthy' | 'watch' | 'blocked'
  reasons: string[]
  evidenceRef: string
  lineageRef: string
  traceChain: string[]
  updatedAt: number
  summary: string
}

export interface CustomerPartnerFeedback {
  id: string
  partnerId: string
  partnerName: string
  feedbackStatus: string
  trustLevel: string
  evidenceCount: number
  summary: string
  updatedAt: number
}

export interface CustomerCapabilityAdoptionSignal {
  id: string
  partnerId: string
  partnerName: string
  adoptionSignal: 'adopted' | 'watch' | 'blocked'
  executionEvidenceCount: number
  costEvidenceCount: number
  settlementDraftCount: number
  reason: string
  updatedAt: number
  summary: string
}

export interface CustomerEvidenceReview {
  id: string
  partnerId: string | null
  partnerName: string
  reviewStatus: 'traceable' | 'review_required' | 'blocked'
  exceptionState: CustomerValidationExceptionState
  evidenceRef: string
  lineageRef: string
  executionEvidenceRef: string
  costLineageRef: string
  settlementLineageRef: string
  traceChain: string[]
  summary: string
  updatedAt: number
}

export interface CustomerNetworkOperationsSummary {
  id: string
  projectId: string
  projectName: string
  dashboardStatus: 'healthy' | 'watch' | 'blocked'
  readyCount: number
  reviewRequiredCount: number
  blockedCount: number
  executionEvidenceCount: number
  costEvidenceCount: number
  settlementCount: number
  partnerCount: number
  summary: string
  updatedAt: number
}

export interface CustomerValidationSnapshot {
  scope: CustomerValidationScope
  query: string
  projects: ProjectWorkspaceListItem[]
  selectedProject: ProjectWorkspaceListItem | null
  summary: {
    projectCount: number
    validationRecordCount: number
    partnerFeedbackCount: number
    adoptionSignalCount: number
    evidenceReviewCount: number
    operationsCount: number
    readyValidationCount: number
    reviewRequiredValidationCount: number
    blockedValidationCount: number
    partnerCount: number
    totalExecutionEvidenceCount: number
    totalCostMicros: number
    totalSettlementAmountMicros: number
  }
  validationRecords: CustomerValidationRecord[]
  partnerFeedback: CustomerPartnerFeedback[]
  adoptionSignals: CustomerCapabilityAdoptionSignal[]
  evidenceReviews: CustomerEvidenceReview[]
  operations: CustomerNetworkOperationsSummary[]
  selectedValidationRecord: CustomerValidationRecord | null
  selectedPartnerFeedback: CustomerPartnerFeedback | null
  selectedAdoptionSignal: CustomerCapabilityAdoptionSignal | null
  selectedEvidenceReview: CustomerEvidenceReview | null
  selectedOperation: CustomerNetworkOperationsSummary | null
  references: {
    projectSources: string[]
    executionSources: string[]
    commercializationSources: string[]
    costSources: string[]
    settlementSources: string[]
    partnerSources: string[]
    evidenceSources: string[]
  }
}

export async function getCustomerValidationSnapshot(
  scope: CustomerValidationScope,
  input: CustomerValidationQuery = {},
): Promise<CustomerValidationSnapshot> {
  const query = normalizeQuery(input.query)
  const projects = (await listProjectWorkspaceItems()).filter((item) => item.project.ownerId === scope.organizationId)
  const selectedProject = chooseProject(projects, input.projectId)
  if (!selectedProject) {
    return buildEmptySnapshot(scope, query, projects)
  }

  const [commercialization, partners, executionSnapshot] = await Promise.all([
    getCommercializationView({
      organizationId: scope.organizationId,
      projectId: selectedProject.project.id,
      role: scope.role,
    }),
    listFederationPartners(scope),
    getFederatedExecutionSnapshot({ organizationId: scope.organizationId, role: scope.role }, { query }),
  ])

  const selectedPartnerViews = await loadPartnerViews(scope, partners.partners, input.partnerId?.trim(), 24)
  const projectExecutions = executionSnapshot.executions.filter((entry) => entry.projectId === selectedProject.project.id)
  const projectEvidence = executionSnapshot.evidence.filter((entry) => entry.projectId === selectedProject.project.id)
  const validationRecords = buildValidationRecords({
    selectedProject,
    commercialization,
    projectExecutions,
    projectEvidence,
    partnerViews: selectedPartnerViews,
  })
  const partnerFeedback = buildPartnerFeedback(selectedPartnerViews)
  const adoptionSignals = buildAdoptionSignals(selectedPartnerViews, commercialization, projectExecutions)
  const evidenceReviews = buildEvidenceReviews(validationRecords, selectedPartnerViews, commercialization, projectEvidence, projectExecutions)
  const operations = buildOperationsSummaries({
    selectedProject,
    validationRecords,
    commercialization,
    projectEvidence,
    partners: selectedPartnerViews,
  })

  return {
    scope,
    query,
    projects,
    selectedProject,
    summary: {
      projectCount: projects.length,
      validationRecordCount: validationRecords.length,
      partnerFeedbackCount: partnerFeedback.length,
      adoptionSignalCount: adoptionSignals.length,
      evidenceReviewCount: evidenceReviews.length,
      operationsCount: operations.length,
      readyValidationCount: validationRecords.filter((item) => item.validationState === 'ready').length,
      reviewRequiredValidationCount: validationRecords.filter((item) => item.validationState === 'review_required').length,
      blockedValidationCount: validationRecords.filter((item) => item.validationState === 'blocked').length,
      partnerCount: selectedPartnerViews.length,
      totalExecutionEvidenceCount: executionSnapshot.summary.evidence,
      totalCostMicros: commercialization.costs.summary.totalCostMicros,
      totalSettlementAmountMicros: commercialization.settlements.reduce((sum, item) => sum + item.amountMicros, 0),
    },
    validationRecords,
    partnerFeedback,
    adoptionSignals,
    evidenceReviews,
    operations,
    selectedValidationRecord: byId(validationRecords, input.validationRecordId) ?? validationRecords[0] ?? null,
    selectedPartnerFeedback: byId(partnerFeedback, input.feedbackId) ?? partnerFeedback[0] ?? null,
    selectedAdoptionSignal: byId(adoptionSignals, input.signalId) ?? adoptionSignals[0] ?? null,
    selectedEvidenceReview: byId(evidenceReviews, input.validationRecordId) ?? evidenceReviews[0] ?? null,
    selectedOperation: operations[0] ?? null,
    references: {
      projectSources: ['src/server/project-workspace.ts'],
      executionSources: ['src/server/v9/federated-execution/federated-execution-service.ts'],
      commercializationSources: ['src/server/v8/commercialization/commercialization-service.ts'],
      costSources: ['src/server/billing/billing-ledger-service.ts', 'src/server/billing/cost-attribution-v2.ts'],
      settlementSources: ['src/server/v9/partner-settlement/partner-settlement-service.ts'],
      partnerSources: ['src/server/v8/federation/federation-service.ts'],
      evidenceSources: ['src/server/audit-service.ts', 'src/server/v8/commercialization/commercialization-service.ts'],
    },
  }
}

function buildValidationRecords(input: {
  selectedProject: ProjectWorkspaceListItem
  commercialization: Awaited<ReturnType<typeof getCommercializationView>>
  projectExecutions: FederatedExecutionSnapshot['executions']
  projectEvidence: FederatedExecutionSnapshot['evidence']
  partnerViews: FederationPartnerView[]
}): CustomerValidationRecord[] {
  const settlements = input.commercialization.settlements
  return input.partnerViews.map((partner) => {
    const settlement = settlements.find((item) => item.partnerName.toLowerCase() === partner.name.toLowerCase()) ?? null
    const partnerExecutionEvidenceCount = input.projectExecutions
      .filter((entry) =>
        entry.providerPartnerLabel.toLowerCase() === partner.name.toLowerCase() ||
        entry.providerOrganizationId === partner.organizationId,
      )
      .reduce((sum, entry) => sum + entry.evidenceCount, 0)
    const reasons = buildReasons(partner, settlement, partnerExecutionEvidenceCount, input.projectEvidence.length)
    const validationState = reasons.some((reason) => isHardBlocker(reason))
      ? 'blocked'
      : reasons.length > 0
        ? 'review_required'
        : 'ready'
    const exceptionState = deriveValidationExceptionState(partner, settlement, validationState, reasons, partnerExecutionEvidenceCount)
    const capabilityAdoptionSignal = deriveAdoptionSignal(validationState, partner, partnerExecutionEvidenceCount, settlement)
    const evidenceReviewStatus = deriveEvidenceReviewStatus(validationState, settlement, partnerExecutionEvidenceCount)
    const costUsageStatus = deriveCostUsageStatus(validationState, settlement, input.commercialization.costs.summary.totalCostMicros)
    const renewalSignal = deriveRenewalSignal(validationState, partner, settlement)
    const networkOperationsStatus = deriveNetworkOperationsStatus(validationState, partner, settlement)
    const updatedAt = Math.max(
      partner.updatedAt,
      settlement?.updatedAt ?? 0,
      input.commercialization.costs.costs[0]?.timestamp ?? 0,
      input.projectExecutions[0]?.updatedAt ?? 0,
    )

    return {
      id: `validation:${partner.id}`,
      projectId: input.selectedProject.project.id,
      projectName: input.selectedProject.project.name,
      partnerId: partner.id,
      partnerName: partner.name,
      validationState,
      partnerFeedbackStatus: partner.status,
      capabilityAdoptionSignal,
      evidenceReviewStatus,
      exceptionState,
      costUsageStatus,
      renewalSignal,
      networkOperationsStatus,
      reasons,
      evidenceRef: settlement?.evidenceRef ?? partner.evidencePackage.checksums.packageHash,
      lineageRef: settlement ? `settlement:${settlement.id}` : partner.evidencePackage.checksums.lineageHash,
      traceChain: buildTraceChain(partner, settlement, input.projectExecutions),
      updatedAt,
      summary: `${partner.name} · ${validationState} · ${capabilityAdoptionSignal} · ${evidenceReviewStatus} · ${costUsageStatus}`,
    }
  })
}

function buildPartnerFeedback(partnerViews: FederationPartnerView[]): CustomerPartnerFeedback[] {
  return partnerViews.map((partner) => ({
    id: `feedback:${partner.id}`,
    partnerId: partner.id,
    partnerName: partner.name,
    feedbackStatus: partner.status,
    trustLevel: partner.trustLevel,
    evidenceCount: partner.evidenceCount,
    summary: `${partner.name} · ${partner.status} · ${partner.trustLevel} · ${partner.evidenceCount} evidence refs`,
    updatedAt: partner.updatedAt,
  }))
}

function buildAdoptionSignals(
  partnerViews: FederationPartnerView[],
  commercialization: Awaited<ReturnType<typeof getCommercializationView>>,
  projectExecutions: FederatedExecutionSnapshot['executions'],
): CustomerCapabilityAdoptionSignal[] {
  return partnerViews.map((partner) => {
    const settlementCount = commercialization.settlements.filter((item) => item.partnerName.toLowerCase() === partner.name.toLowerCase()).length
    const executionEvidenceCount = projectExecutions.filter((entry) =>
      entry.providerPartnerLabel.toLowerCase() === partner.name.toLowerCase(),
    ).reduce((sum, entry) => sum + entry.evidenceCount, 0)
    const costEvidenceCount = commercialization.costs.costs.filter((item) => item.projectId === commercialization.scope.projectId).length
    const adoptionSignal = partner.status === 'REVOKED' || partner.credentialStatus === 'revoked'
      ? 'blocked'
      : partner.status === 'SUSPENDED' || partner.trustDecision === 'WARN'
        ? 'watch'
        : executionEvidenceCount > 0 && costEvidenceCount > 0
          ? 'adopted'
          : 'watch'
    const reason =
      adoptionSignal === 'blocked'
        ? 'Partner lifecycle blocks capability adoption'
        : adoptionSignal === 'watch'
          ? 'Capability adoption should be reviewed against evidence and cost lineage'
          : 'Capability adoption is supported by execution and cost evidence'
    return {
      id: `adoption:${partner.id}`,
      partnerId: partner.id,
      partnerName: partner.name,
      adoptionSignal,
      executionEvidenceCount,
      costEvidenceCount,
      settlementDraftCount: settlementCount,
      reason,
      updatedAt: partner.updatedAt,
      summary: `${partner.name} · ${adoptionSignal} · ${executionEvidenceCount} execution evidence refs`,
    }
  })
}

function buildEvidenceReviews(
  validationRecords: CustomerValidationRecord[],
  partnerViews: FederationPartnerView[],
  commercialization: Awaited<ReturnType<typeof getCommercializationView>>,
  projectEvidence: FederatedExecutionSnapshot['evidence'],
  projectExecutions: FederatedExecutionSnapshot['executions'],
): CustomerEvidenceReview[] {
  return validationRecords.map((record) => {
    const partner = partnerViews.find((item) => item.id === record.partnerId) ?? null
    const settlement = commercialization.settlements.find((item) => item.partnerName.toLowerCase() === record.partnerName.toLowerCase()) ?? null
    const executionEvidenceRef = projectEvidence[0]?.sourceReference ?? 'execution:evidence:none'
    const costLineageRef = settlement?.evidenceRef ?? `cost-lineage:${record.partnerId ?? record.id}:missing`
    const settlementLineageRef = settlement ? `settlement:${settlement.id}` : `settlement-lineage:${record.partnerId ?? record.id}:missing`
    return {
      id: `evidence:${record.id}`,
      partnerId: record.partnerId,
      partnerName: record.partnerName,
      reviewStatus: record.validationState === 'blocked'
        ? 'blocked'
        : record.validationState === 'review_required'
          ? 'review_required'
          : 'traceable',
      exceptionState: record.exceptionState,
      evidenceRef: record.evidenceRef,
      lineageRef: record.lineageRef,
      executionEvidenceRef,
      costLineageRef,
      settlementLineageRef,
      traceChain: buildEvidenceTraceChain(record, partner, settlement, projectExecutions),
      summary: `${record.partnerName} · ${record.validationState} · ${executionEvidenceRef}`,
      updatedAt: record.updatedAt,
    }
  })
}

function buildOperationsSummaries(input: {
  selectedProject: ProjectWorkspaceListItem
  validationRecords: CustomerValidationRecord[]
  commercialization: Awaited<ReturnType<typeof getCommercializationView>>
  projectEvidence: FederatedExecutionSnapshot['evidence']
  partners: FederationPartnerView[]
}): CustomerNetworkOperationsSummary[] {
  const readyCount = input.validationRecords.filter((item) => item.validationState === 'ready').length
  const reviewRequiredCount = input.validationRecords.filter((item) => item.validationState === 'review_required').length
  const blockedCount = input.validationRecords.filter((item) => item.validationState === 'blocked').length
  const dashboardStatus: CustomerNetworkOperationsSummary['dashboardStatus'] =
    blockedCount > 0 ? 'blocked' : reviewRequiredCount > 0 ? 'watch' : 'healthy'
  return [
    {
      id: `operations:${input.selectedProject.project.id}`,
      projectId: input.selectedProject.project.id,
      projectName: input.selectedProject.project.name,
      dashboardStatus,
      readyCount,
      reviewRequiredCount,
      blockedCount,
      executionEvidenceCount: input.projectEvidence.length,
      costEvidenceCount: input.commercialization.costs.costs.length,
      settlementCount: input.commercialization.settlements.length,
      partnerCount: input.partners.length,
      summary: `${input.selectedProject.project.name} · ${dashboardStatus} · ${readyCount} ready / ${reviewRequiredCount} review / ${blockedCount} blocked`,
      updatedAt: Math.max(input.selectedProject.project.updatedAt, input.projectEvidence[0]?.createdAt ?? 0),
    },
  ]
}

function buildReasons(
  partner: FederationPartnerView,
  settlement: Awaited<ReturnType<typeof getCommercializationView>>['settlements'][number] | null,
  executionEvidenceCount: number,
  totalExecutionEvidenceCount: number,
): string[] {
  const reasons: string[] = []
  if (!settlement) reasons.push('Missing settlement draft lineage')
  if (executionEvidenceCount === 0) reasons.push('Missing execution evidence from WP3 records')
  if (totalExecutionEvidenceCount === 0) reasons.push('Missing organization execution evidence')
  if (partner.status === 'REVOKED') reasons.push('Partner is revoked')
  if (partner.status === 'SUSPENDED') reasons.push('Partner is suspended')
  if (partner.credentialStatus === 'revoked') reasons.push('Partner credential is revoked')
  if (partner.credentialStatus === 'expired' || (partner.credentialExpiresAt != null && partner.credentialExpiresAt <= Date.now())) {
    reasons.push('Validation approval has expired')
  }
  if (partner.trustDecisionReason?.toLowerCase().includes('deprecated')) reasons.push('Capability regression requires review')
  if (partner.trustDecision === 'WARN') reasons.push('Partner validation has been downgraded')
  if (settlement?.status === 'disputed') reasons.push('Disputed usage requires review')
  if (settlement?.evidenceRef === null) reasons.push('Missing cost lineage from WP4 attribution records')
  if (settlement && settlement.amountMicros > 0 && settlement.usageUnits === 0) reasons.push('Evidence conflict between usage and settlement')
  if (settlement?.updatedAt && Date.now() - settlement.updatedAt > 7 * 24 * 60 * 60 * 1000) reasons.push('Stale attribution')
  return reasons
}

function buildTraceChain(
  partner: FederationPartnerView,
  settlement: Awaited<ReturnType<typeof getCommercializationView>>['settlements'][number] | null,
  projectExecutions: FederatedExecutionSnapshot['executions'],
): string[] {
  const chain = [
    `partner:${partner.id}`,
    `trust:${partner.trustReview.decision}`,
    `evidence:${partner.evidencePackage.checksums.packageHash}`,
    `lineage:${partner.evidencePackage.checksums.lineageHash}`,
    `execution:${projectExecutions[0]?.id ?? 'none'}`,
  ]
  if (settlement) {
    chain.push(`settlement:${settlement.id}`)
    if (settlement.evidenceRef) chain.push(`settlement-evidence:${settlement.evidenceRef}`)
  }
  return chain
}

function buildEvidenceTraceChain(
  record: CustomerValidationRecord,
  partner: FederationPartnerView | null,
  settlement: Awaited<ReturnType<typeof getCommercializationView>>['settlements'][number] | null,
  projectExecutions: FederatedExecutionSnapshot['executions'],
): string[] {
  const chain = [
    `validation:${record.id}`,
    `execution-evidence:${projectExecutions[0]?.id ?? 'none'}`,
    `cost-lineage:${settlement?.evidenceRef ?? 'missing'}`,
    `settlement-lineage:${settlement ? `settlement:${settlement.id}` : 'missing'}`,
  ]
  if (partner) {
    chain.push(`partner:${partner.id}`)
    chain.push(`trust:${partner.trustReview.decision}`)
  }
  return chain
}

function deriveAdoptionSignal(
  validationState: CustomerValidationRecord['validationState'],
  partner: FederationPartnerView,
  executionEvidenceCount: number,
  settlement: Awaited<ReturnType<typeof getCommercializationView>>['settlements'][number] | null,
): CustomerCapabilityAdoptionSignal['adoptionSignal'] {
  if (validationState === 'blocked' || partner.status === 'REVOKED' || partner.credentialStatus === 'revoked') return 'blocked'
  if (executionEvidenceCount > 0 && settlement) return 'adopted'
  return 'watch'
}

function deriveEvidenceReviewStatus(
  validationState: CustomerValidationRecord['validationState'],
  settlement: Awaited<ReturnType<typeof getCommercializationView>>['settlements'][number] | null,
  executionEvidenceCount: number,
): CustomerEvidenceReview['reviewStatus'] {
  if (validationState === 'blocked') return 'blocked'
  if (validationState === 'review_required' || !settlement || executionEvidenceCount === 0) return 'review_required'
  return 'traceable'
}

function deriveCostUsageStatus(
  validationState: CustomerValidationRecord['validationState'],
  settlement: Awaited<ReturnType<typeof getCommercializationView>>['settlements'][number] | null,
  totalCostMicros: number,
): CustomerValidationRecord['costUsageStatus'] {
  if (validationState === 'blocked') return 'blocked'
  if (!settlement || totalCostMicros === 0) return 'review_required'
  if (settlement.amountMicros === 0) return 'review_required'
  return 'aligned'
}

function deriveValidationExceptionState(
  partner: FederationPartnerView,
  settlement: Awaited<ReturnType<typeof getCommercializationView>>['settlements'][number] | null,
  validationState: CustomerValidationRecord['validationState'],
  reasons: string[],
  executionEvidenceCount: number,
): CustomerValidationExceptionState {
  if (partner.status === 'REVOKED' || partner.credentialStatus === 'revoked') return 'revoked_partner'
  if (partner.status === 'SUSPENDED') return 'suspended_partner'
  if (partner.credentialStatus === 'expired' || (partner.credentialExpiresAt != null && partner.credentialExpiresAt <= Date.now())) return 'validation_expired'
  if (partner.evidenceCount === 0 || partner.trustDecision === 'FAIL') return 'capability_unavailable'
  if (partner.trustDecisionReason?.toLowerCase().includes('deprecated')) return 'capability_regression'
  if (partner.trustDecision === 'WARN') return 'partner_downgrade'
  if (settlement?.status === 'disputed') return 'disputed_usage'
  if (settlement?.updatedAt && Date.now() - settlement.updatedAt > 7 * 24 * 60 * 60 * 1000) return 'stale_evidence'
  if (settlement && settlement.amountMicros > 0 && settlement.usageUnits === 0) return 'evidence_conflict'
  if (settlement === null || settlement.evidenceRef === null || executionEvidenceCount === 0) return 'missing_lineage'
  if (validationState === 'blocked' || reasons.length > 0) return 'rejected_validation'
  return 'none'
}

function deriveRenewalSignal(
  validationState: CustomerValidationRecord['validationState'],
  partner: FederationPartnerView,
  settlement: Awaited<ReturnType<typeof getCommercializationView>>['settlements'][number] | null,
): CustomerValidationRecord['renewalSignal'] {
  if (validationState === 'blocked' || partner.status === 'REVOKED' || partner.credentialStatus === 'revoked') return 'block'
  if (partner.status === 'SUSPENDED' || partner.credentialStatus === 'expired' || (partner.credentialExpiresAt != null && partner.credentialExpiresAt <= Date.now()) || !settlement) return 'monitor'
  return 'renew'
}

function deriveNetworkOperationsStatus(
  validationState: CustomerValidationRecord['validationState'],
  partner: FederationPartnerView,
  settlement: Awaited<ReturnType<typeof getCommercializationView>>['settlements'][number] | null,
): CustomerValidationRecord['networkOperationsStatus'] {
  if (
    validationState === 'blocked' ||
    partner.status === 'REVOKED' ||
    partner.credentialStatus === 'expired' ||
    (partner.credentialExpiresAt != null && partner.credentialExpiresAt <= Date.now()) ||
    settlement === null
  ) {
    return 'blocked'
  }
  if (validationState === 'review_required' || partner.status === 'SUSPENDED' || partner.trustDecision === 'WARN') return 'watch'
  return 'healthy'
}

function isHardBlocker(reason: string): boolean {
  return (
    reason.includes('revoked') ||
    reason.includes('suspended') ||
    reason.includes('Validation approval has expired') ||
    reason.includes('Evidence conflict between usage and settlement') ||
    reason.includes('Missing settlement draft lineage') ||
    reason.includes('Missing execution evidence')
  )
}

function buildEmptySnapshot(
  scope: CustomerValidationScope,
  query: string,
  projects: ProjectWorkspaceListItem[],
): CustomerValidationSnapshot {
  return {
    scope,
    query,
    projects,
    selectedProject: null,
    summary: {
      projectCount: projects.length,
      validationRecordCount: 0,
      partnerFeedbackCount: 0,
      adoptionSignalCount: 0,
      evidenceReviewCount: 0,
      operationsCount: 0,
      readyValidationCount: 0,
      reviewRequiredValidationCount: 0,
      blockedValidationCount: 0,
      partnerCount: 0,
      totalExecutionEvidenceCount: 0,
      totalCostMicros: 0,
      totalSettlementAmountMicros: 0,
    },
    validationRecords: [],
    partnerFeedback: [],
    adoptionSignals: [],
    evidenceReviews: [],
    operations: [],
    selectedValidationRecord: null,
    selectedPartnerFeedback: null,
    selectedAdoptionSignal: null,
    selectedEvidenceReview: null,
    selectedOperation: null,
    references: {
      projectSources: ['src/server/project-workspace.ts'],
      executionSources: ['src/server/v9/federated-execution/federated-execution-service.ts'],
      commercializationSources: ['src/server/v8/commercialization/commercialization-service.ts'],
      costSources: ['src/server/billing/billing-ledger-service.ts'],
      settlementSources: ['src/server/v9/partner-settlement/partner-settlement-service.ts'],
      partnerSources: ['src/server/v8/federation/federation-service.ts'],
      evidenceSources: ['src/server/audit-service.ts'],
    },
  }
}

async function loadPartnerViews(
  scope: CustomerValidationScope,
  partners: FederationPartnerSummary[],
  selectedPartnerId: string | undefined,
  maxCount: number,
): Promise<FederationPartnerView[]> {
  const targetPartners = selectedPartnerId
    ? partners.filter((partner) => partner.id === selectedPartnerId)
    : partners.slice(0, maxCount)
  const views = await Promise.all(targetPartners.map(async (partner) => getFederationPartnerView(scope, partner.id)))
  return views.filter((view): view is FederationPartnerView => Boolean(view))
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

function byId<T extends { id: string }>(items: T[], id?: string): T | null {
  if (!id) return null
  return items.find((item) => item.id === id) ?? null
}
