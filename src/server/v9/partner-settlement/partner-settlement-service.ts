import { getCommercializationView } from '@/server/v8/commercialization'
import type { FederationPartnerSummary } from '@/server/v8/federation'
import { getFederationPartnerView, listFederationPartners } from '@/server/v8/federation'
import { listProjectWorkspaceItems, type ProjectWorkspaceListItem } from '@/server/project-workspace'

export type PartnerSettlementRole = 'viewer' | 'member' | 'admin' | 'owner'

export interface PartnerSettlementScope {
  organizationId: string
  role: PartnerSettlementRole
}

export interface PartnerSettlementQuery {
  query?: string
  projectId?: string
  partnerId?: string
  settlementDraftId?: string
  reputationSignalId?: string
  renewalSignalId?: string
  lifecycleFeedbackId?: string
}

export interface PartnerSettlementDraft {
  id: string
  projectId: string
  projectName: string
  partnerId: string | null
  partnerName: string
  settlementStatus: 'draft' | 'review_required' | 'ready' | 'blocked'
  eligibilityStatus: 'eligible' | 'review_required' | 'blocked'
  eligibilityReasons: string[]
  amountMicros: number
  currency: string
  usageUnits: number
  evidenceRef: string
  lineageRef: string
  costLineageRef: string
  traceChain: string[]
  updatedAt: number
  summary: string
}

export interface PartnerReputationSignal {
  id: string
  partnerId: string
  partnerName: string
  trustLevel: string
  partnerStatus: string
  signal: 'positive' | 'watch' | 'negative'
  reason: string
  evidenceCount: number
  settlementDraftCount: number
  updatedAt: number
  summary: string
}

export interface PartnerRenewalSignal {
  id: string
  partnerId: string
  partnerName: string
  credentialStatus: string | null
  signal: 'renew' | 'monitor' | 'block'
  reason: string
  evidenceCount: number
  settlementDraftCount: number
  trustDecision: string | null
  updatedAt: number
  summary: string
}

export interface PartnerLifecycleFeedback {
  id: string
  partnerId: string | null
  partnerName: string
  feedbackType: 'settlement' | 'reputation' | 'renewal' | 'audit'
  sourceRef: string
  evidenceRef: string
  status: string
  createdAt: number
  summary: string
}

export interface PartnerSettlementSnapshot {
  scope: PartnerSettlementScope
  query: string
  projects: ProjectWorkspaceListItem[]
  selectedProject: ProjectWorkspaceListItem | null
  summary: {
    projectCount: number
    settlementDraftCount: number
    reputationSignalCount: number
    renewalSignalCount: number
    lifecycleFeedbackCount: number
    partnerCount: number
    totalSettlementAmountMicros: number
    eligibleSettlementCount: number
    reviewRequiredSettlementCount: number
    blockedSettlementCount: number
    revokedSettlementCount: number
    deprecatedCapabilitySettlementCount: number
    costEvidenceMismatchCount: number
    staleAttributionSettlementCount: number
    expiredApprovalCount: number
  }
  settlementDrafts: PartnerSettlementDraft[]
  reputationSignals: PartnerReputationSignal[]
  renewalSignals: PartnerRenewalSignal[]
  lifecycleFeedback: PartnerLifecycleFeedback[]
  selectedSettlementDraft: PartnerSettlementDraft | null
  selectedReputationSignal: PartnerReputationSignal | null
  selectedRenewalSignal: PartnerRenewalSignal | null
  selectedLifecycleFeedback: PartnerLifecycleFeedback | null
  references: {
    projectSources: string[]
    commercializationSources: string[]
    costSources: string[]
    partnerSources: string[]
    evidenceSources: string[]
    lineageSources: string[]
  }
}

export async function getPartnerSettlementSnapshot(
  scope: PartnerSettlementScope,
  input: PartnerSettlementQuery = {},
): Promise<PartnerSettlementSnapshot> {
  const query = normalizeQuery(input.query)
  const projects = (await listProjectWorkspaceItems()).filter((item) => item.project.ownerId === scope.organizationId)
  const selectedProject = chooseProject(projects, input.projectId)

  if (!selectedProject) {
    return buildEmptySnapshot(scope, query, projects, [])
  }

  const [commercialization, partners] = await Promise.all([
    getCommercializationView({
      organizationId: scope.organizationId,
      projectId: selectedProject.project.id,
      role: scope.role,
    }),
    listFederationPartners(scope),
  ])

  const selectedPartnerViews = await loadPartnerViews(scope, partners.partners, input.partnerId?.trim(), 12)
  const settlementDrafts = buildSettlementDrafts(selectedProject, commercialization, selectedPartnerViews)
  const reputationSignals = buildReputationSignals(selectedPartnerViews, settlementDrafts)
  const renewalSignals = buildRenewalSignals(selectedPartnerViews, settlementDrafts)
  const lifecycleFeedback = buildLifecycleFeedback({
    partnerViews: selectedPartnerViews,
    settlementDrafts,
    commercialization,
    selectedProject,
  })

  return {
    scope,
    query,
    projects,
    selectedProject,
    summary: {
      projectCount: projects.length,
      settlementDraftCount: settlementDrafts.length,
      reputationSignalCount: reputationSignals.length,
      renewalSignalCount: renewalSignals.length,
      lifecycleFeedbackCount: lifecycleFeedback.length,
      partnerCount: selectedPartnerViews.length,
      totalSettlementAmountMicros: settlementDrafts.reduce((sum, item) => sum + item.amountMicros, 0),
      eligibleSettlementCount: settlementDrafts.filter((item) => item.eligibilityStatus === 'eligible').length,
      reviewRequiredSettlementCount: settlementDrafts.filter((item) => item.eligibilityStatus === 'review_required').length,
      blockedSettlementCount: settlementDrafts.filter((item) => item.eligibilityStatus === 'blocked').length,
      revokedSettlementCount: countReason(settlementDrafts, 'Partner is revoked'),
      deprecatedCapabilitySettlementCount: countReason(settlementDrafts, 'Capability is deprecated'),
      costEvidenceMismatchCount: countReason(settlementDrafts, 'Cost evidence mismatch'),
      staleAttributionSettlementCount: countReason(settlementDrafts, 'Stale attribution'),
      expiredApprovalCount: countReason(settlementDrafts, 'Partner approval has expired'),
    },
    settlementDrafts,
    reputationSignals,
    renewalSignals,
    lifecycleFeedback,
    selectedSettlementDraft:
      byId(settlementDrafts, input.settlementDraftId) ??
      byId(settlementDrafts, input.partnerId ? settlementDrafts.find((item) => item.partnerId === input.partnerId)?.id : undefined) ??
      settlementDrafts[0] ??
      null,
    selectedReputationSignal:
      byId(reputationSignals, input.reputationSignalId) ??
      byId(reputationSignals, input.partnerId ? reputationSignals.find((item) => item.partnerId === input.partnerId)?.id : undefined) ??
      reputationSignals[0] ??
      null,
    selectedRenewalSignal:
      byId(renewalSignals, input.renewalSignalId) ??
      byId(renewalSignals, input.partnerId ? renewalSignals.find((item) => item.partnerId === input.partnerId)?.id : undefined) ??
      renewalSignals[0] ??
      null,
    selectedLifecycleFeedback:
      byId(lifecycleFeedback, input.lifecycleFeedbackId) ??
      lifecycleFeedback[0] ??
      null,
    references: {
      projectSources: ['src/server/project-workspace.ts'],
      commercializationSources: ['src/server/v8/commercialization/commercialization-service.ts', 'src/app/api/v8/commercialization/route.ts'],
      costSources: ['src/server/billing/billing-ledger-service.ts', 'src/server/billing/cost-attribution-v2.ts'],
      partnerSources: ['src/server/v8/federation/federation-service.ts'],
      evidenceSources: ['src/server/audit-service.ts', 'src/server/v9/federated-execution/federated-execution-service.ts'],
      lineageSources: ['src/server/v8/commercialization/commercialization-service.ts', 'src/server/v8/federation/federation-service.ts'],
    },
  }
}

function buildSettlementDrafts(
  selectedProject: ProjectWorkspaceListItem,
  commercialization: Awaited<ReturnType<typeof getCommercializationView>>,
  partnerViews: NonNullable<Awaited<ReturnType<typeof getFederationPartnerView>>>[],
): PartnerSettlementDraft[] {
  const settlements = commercialization.settlements
  const costsBySettlement = commercialization.costs.costs
  const totalCostMicros = commercialization.costs.summary.totalCostMicros
  const latestCostTimestamp = costsBySettlement.reduce((max, item) => Math.max(max, item.timestamp), 0)
  const lineagesBySettlement = commercialization.lineage

  return settlements.map((settlement) => {
    const matchingCosts = costsBySettlement
    const matchingLineage =
      lineagesBySettlement.find((entry) => entry.kind === 'settlement' && entry.id === settlement.id) ??
      lineagesBySettlement.find((entry) => entry.kind === 'audit') ??
      lineagesBySettlement[0] ??
      null
    const status = deriveSettlementStatus(settlement.status)
    const matchedPartner = partnerViews.find((partner) => partner.name.toLowerCase() === settlement.partnerName.toLowerCase()) ?? null
    const eligibility = deriveSettlementEligibility({
      settlement,
      status,
      partner: matchedPartner,
      matchingCosts,
      matchingLineage,
      projectCostMicros: totalCostMicros,
      latestCostTimestamp,
    })
    const costLineageRef = matchingCosts.length > 0 ? `cost-lineage:${matchingCosts.map((item) => item.id).join('|')}` : `cost-lineage:${settlement.id}:missing`
    const traceChain = buildTraceChain({
      settlement,
      matchingCosts,
      matchingLineage,
      partner: matchedPartner,
    })
    return {
      id: `settlement-draft:${settlement.id}`,
      projectId: selectedProject.project.id,
      projectName: selectedProject.project.name,
      partnerId: matchedPartner?.id ?? null,
      partnerName: settlement.partnerName,
      settlementStatus: status,
      eligibilityStatus: eligibility.status,
      eligibilityReasons: eligibility.reasons,
      amountMicros: settlement.amountMicros + matchingCosts.reduce((sum, item) => sum + item.costMicros, 0),
      currency: settlement.currency,
      usageUnits: settlement.usageUnits,
      evidenceRef: settlement.evidenceRef ?? matchingLineage?.detail ?? `settlement:${settlement.id}`,
      lineageRef: matchingLineage ? matchingLineage.id : `lineage:${settlement.id}`,
      costLineageRef,
      traceChain,
      updatedAt: settlement.updatedAt,
      summary: `${settlement.partnerName} · ${status} · ${eligibility.status} · ${formatMicros(settlement.amountMicros)} · ${settlement.usageUnits} usage units`,
    }
  })
}

function buildReputationSignals(
  partnerViews: NonNullable<Awaited<ReturnType<typeof getFederationPartnerView>>>[],
  settlementDrafts: PartnerSettlementDraft[],
): PartnerReputationSignal[] {
  return partnerViews.map((partner) => {
    const draftCount = settlementDrafts.filter((draft) => draft.partnerName.toLowerCase() === partner.name.toLowerCase()).length
    const signal = partner.status === 'REVOKED' || partner.trustDecision === 'FAIL'
      ? 'negative'
      : partner.status === 'SUSPENDED' || partner.trustDecision === 'WARN'
        ? 'watch'
        : 'positive'
    const reason =
      signal === 'negative'
        ? 'Partner trust or revocation history requires manual review'
        : signal === 'watch'
          ? 'Partner is active but still carries review or renewal caution'
          : 'Partner trust and evidence support a positive signal'
    return {
      id: `reputation:${partner.id}`,
      partnerId: partner.id,
      partnerName: partner.name,
      trustLevel: partner.trustLevel,
      partnerStatus: partner.status,
      signal,
      reason,
      evidenceCount: partner.evidenceCount,
      settlementDraftCount: draftCount,
      updatedAt: partner.updatedAt,
      summary: `${partner.name} · ${signal} · ${partner.trustLevel} · ${draftCount} settlement drafts`,
    }
  })
}

function buildRenewalSignals(
  partnerViews: NonNullable<Awaited<ReturnType<typeof getFederationPartnerView>>>[],
  settlementDrafts: PartnerSettlementDraft[],
): PartnerRenewalSignal[] {
  return partnerViews.map((partner) => {
    const draftCount = settlementDrafts.filter((draft) => draft.partnerName.toLowerCase() === partner.name.toLowerCase()).length
    const signal =
      partner.credentialStatus === 'revoked' || partner.status === 'REVOKED'
        ? 'block'
        : partner.credentialStatus === 'expired' || partner.status === 'SUSPENDED'
          ? 'monitor'
          : draftCount > 0
            ? 'renew'
            : 'monitor'
    const reason =
      signal === 'block'
        ? 'Partner credential or lifecycle state blocks renewal'
        : signal === 'monitor'
          ? 'Partner should be monitored before renewal confirmation'
          : 'Commercial activity and evidence support renewal review'
    return {
      id: `renewal:${partner.id}`,
      partnerId: partner.id,
      partnerName: partner.name,
      credentialStatus: partner.credentialStatus,
      signal,
      reason,
      evidenceCount: partner.evidenceCount,
      settlementDraftCount: draftCount,
      trustDecision: partner.trustDecision,
      updatedAt: partner.updatedAt,
      summary: `${partner.name} · ${signal} · ${partner.credentialStatus ?? 'no credential'} · ${draftCount} settlement drafts`,
    }
  })
}

function deriveSettlementEligibility(input: {
  settlement: { status: string; disputedAt: number | null; evidenceRef: string | null; amountMicros: number; updatedAt: number }
  status: PartnerSettlementDraft['settlementStatus']
  partner: NonNullable<Awaited<ReturnType<typeof getFederationPartnerView>>> | null
  matchingCosts: Array<{ id: string; costMicros: number; projectId: string; provider: string; model: string; currency: string; timestamp: number }>
  matchingLineage: { id: string; kind: string; label: string; detail: string; createdAt: number } | null
  projectCostMicros: number
  latestCostTimestamp: number
}): { status: PartnerSettlementDraft['eligibilityStatus']; reasons: string[] } {
  const reasons: string[] = []
  if (!input.matchingCosts.length) reasons.push('Missing cost lineage from WP4 attribution records')
  if (!input.settlement.evidenceRef) reasons.push('Missing settlement evidence reference')
  if (!input.matchingLineage) reasons.push('Missing commercial lineage reference')
  if (input.settlement.disputedAt || input.status === 'review_required') reasons.push('Disputed usage requires review')
  if (!input.partner) reasons.push('Missing partner identity binding')
  if (input.partner?.status === 'SUSPENDED') reasons.push('Partner is suspended')
  if (input.partner?.status === 'REVOKED') reasons.push('Partner is revoked')
  if (input.partner?.trustDecisionReason?.toLowerCase().includes('deprecated')) {
    reasons.push('Capability is deprecated')
  } else if (input.partner?.trustReview.controlResults.runtimeCapability !== 'PASS') {
    reasons.push('Runtime capability evidence is not approved')
  }
  if (input.partner?.credentialStatus === 'revoked') {
    reasons.push('Partner credential is revoked')
  }
  if (input.partner?.credentialStatus === 'expired' || (input.partner?.credentialExpiresAt != null && input.partner.credentialExpiresAt <= Date.now())) {
    reasons.push('Partner approval has expired')
  }
  if (input.partner?.trustReview.reviewedAt && Date.now() - input.partner.trustReview.reviewedAt > 7 * 24 * 60 * 60 * 1000) {
    reasons.push('Stale approval review')
  }
  const absoluteAmountDeltaMicros = Math.abs(input.settlement.amountMicros - input.projectCostMicros)
  if (input.projectCostMicros > 0 && absoluteAmountDeltaMicros > Math.max(150_000, input.projectCostMicros * 0.35)) {
    reasons.push('Cost evidence mismatch')
  }
  if (input.latestCostTimestamp > 0 && input.settlement.disputedAt === null && input.latestCostTimestamp - input.settlement.updatedAt > 6 * 60 * 60 * 1000) {
    reasons.push('Stale attribution')
  }

  const status: PartnerSettlementDraft['eligibilityStatus'] =
    reasons.length === 0 ? 'eligible' : reasons.some((reason) => reason.includes('revoked') || reason.includes('suspended')) ? 'blocked' : 'review_required'
  return { status, reasons }
}

function countReason(settlementDrafts: PartnerSettlementDraft[], reason: string): number {
  return settlementDrafts.filter((draft) => draft.eligibilityReasons.includes(reason)).length
}

function buildTraceChain(input: {
  settlement: { id: string; evidenceRef: string | null; status: string; disputedAt: number | null }
  matchingCosts: Array<{ id: string; costMicros: number; projectId: string; provider: string; model: string; currency: string; timestamp: number }>
  matchingLineage: { id: string; kind: string; label: string; detail: string; createdAt: number } | null
  partner: NonNullable<Awaited<ReturnType<typeof getFederationPartnerView>>> | null
}): string[] {
  const chain = [
    `settlement:${input.settlement.id}`,
    ...(input.settlement.evidenceRef ? [`evidence:${input.settlement.evidenceRef}`] : []),
    ...(input.matchingLineage ? [`lineage:${input.matchingLineage.id}`] : []),
    ...input.matchingCosts.map((item) => `cost:${item.id}`),
    ...(input.partner ? [`partner:${input.partner.id}`, `trust:${input.partner.trustReview.decision}`] : []),
  ]
  if (input.settlement.disputedAt) chain.push(`dispute:${input.settlement.disputedAt}`)
  return chain
}

function buildLifecycleFeedback(input: {
  partnerViews: NonNullable<Awaited<ReturnType<typeof getFederationPartnerView>>>[]
  settlementDrafts: PartnerSettlementDraft[]
  commercialization: Awaited<ReturnType<typeof getCommercializationView>>
  selectedProject: ProjectWorkspaceListItem
}): PartnerLifecycleFeedback[] {
  const settlementFeedback = input.settlementDrafts.map((draft, index) => ({
    id: `feedback:settlement:${draft.id}`,
    partnerId: draft.partnerId,
    partnerName: draft.partnerName,
    feedbackType: 'settlement' as const,
    sourceRef: draft.lineageRef,
    evidenceRef: draft.evidenceRef,
    status: draft.settlementStatus,
    createdAt: draft.updatedAt + index,
    summary: `${draft.partnerName} · settlement ${draft.settlementStatus} · ${formatMicros(draft.amountMicros)}`,
  }))
  const reputationFeedback = input.partnerViews.map((partner) => ({
    id: `feedback:reputation:${partner.id}`,
    partnerId: partner.id,
    partnerName: partner.name,
    feedbackType: 'reputation' as const,
    sourceRef: `partner:${partner.id}`,
    evidenceRef: partner.evidencePackage.checksums.packageHash,
    status: partner.status,
    createdAt: partner.updatedAt,
    summary: `${partner.name} · reputation ${partner.trustLevel} · ${partner.trustDecision ?? 'undecided'}`,
  }))
  const renewalFeedback = input.partnerViews.map((partner) => ({
    id: `feedback:renewal:${partner.id}`,
    partnerId: partner.id,
    partnerName: partner.name,
    feedbackType: 'renewal' as const,
    sourceRef: `credential:${partner.credentials[0]?.id ?? partner.id}`,
    evidenceRef: partner.evidencePackage.checksums.manifestHash,
    status: partner.credentialStatus ?? 'issued',
    createdAt: partner.updatedAt,
    summary: `${partner.name} · renewal ${partner.credentialStatus ?? 'issued'} · ${partner.evidenceCount} evidence refs`,
  }))
  const auditFeedback = commercializationAuditFeedback(input.commercialization, input.selectedProject)
  return [...settlementFeedback, ...reputationFeedback, ...renewalFeedback, ...auditFeedback].sort((a, b) => b.createdAt - a.createdAt)
}

function commercializationAuditFeedback(
  commercialization: Awaited<ReturnType<typeof getCommercializationView>>,
  selectedProject: ProjectWorkspaceListItem,
): PartnerLifecycleFeedback[] {
  return commercialization.lineage
    .filter((entry) => entry.kind === 'audit')
    .slice(0, 8)
    .map((entry) => ({
      id: `feedback:audit:${entry.id}`,
      partnerId: null,
      partnerName: selectedProject.project.name,
      feedbackType: 'audit' as const,
      sourceRef: entry.id,
      evidenceRef: entry.detail,
      status: 'audit',
      createdAt: entry.createdAt,
      summary: `${entry.label} · ${entry.detail.slice(0, 80)}`,
    }))
}

function deriveSettlementStatus(status: string): PartnerSettlementDraft['settlementStatus'] {
  switch (status) {
    case 'settled':
      return 'ready'
    case 'issued':
    case 'pending':
    case 'draft':
      return 'draft'
    case 'disputed':
      return 'review_required'
    default:
      return 'review_required'
  }
}

function buildEmptySnapshot(
  scope: PartnerSettlementScope,
  query: string,
  projects: ProjectWorkspaceListItem[],
  partners: FederationPartnerSummary[],
): PartnerSettlementSnapshot {
  return {
    scope,
    query,
    projects,
    selectedProject: null,
    summary: {
      projectCount: projects.length,
      settlementDraftCount: 0,
      reputationSignalCount: 0,
      renewalSignalCount: 0,
      lifecycleFeedbackCount: 0,
      partnerCount: partners.length,
      totalSettlementAmountMicros: 0,
      eligibleSettlementCount: 0,
      reviewRequiredSettlementCount: 0,
      blockedSettlementCount: 0,
      revokedSettlementCount: 0,
      deprecatedCapabilitySettlementCount: 0,
      costEvidenceMismatchCount: 0,
      staleAttributionSettlementCount: 0,
      expiredApprovalCount: 0,
    },
    settlementDrafts: [],
    reputationSignals: [],
    renewalSignals: [],
    lifecycleFeedback: [],
    selectedSettlementDraft: null,
    selectedReputationSignal: null,
    selectedRenewalSignal: null,
    selectedLifecycleFeedback: null,
    references: {
      projectSources: ['src/server/project-workspace.ts'],
      commercializationSources: ['src/server/v8/commercialization/commercialization-service.ts'],
      costSources: ['src/server/billing/billing-ledger-service.ts'],
      partnerSources: ['src/server/v8/federation/federation-service.ts'],
      evidenceSources: ['src/server/audit-service.ts'],
      lineageSources: ['src/server/v8/commercialization/commercialization-service.ts'],
    },
  }
}

async function loadPartnerViews(
  scope: PartnerSettlementScope,
  partners: FederationPartnerSummary[],
  selectedPartnerId: string | undefined,
  maxCount: number,
) {
  const targetPartners = selectedPartnerId
    ? partners.filter((partner) => partner.id === selectedPartnerId)
    : partners.slice(0, maxCount)
  const views = await Promise.all(targetPartners.map(async (partner) => getFederationPartnerView(scope, partner.id)))
  return views.filter((view): view is NonNullable<typeof view> => Boolean(view))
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

function formatMicros(micros: number): string {
  return `$${(micros / 1_000_000).toFixed(6)}`
}
