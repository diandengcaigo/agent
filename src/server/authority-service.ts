import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { DecisionLedgerEntryRow, TeamCharterRow } from '@/db/schema'

import { getDecisionLedgerReadiness, listDecisionLedgerEntries } from './decision-ledger-service'
import { getTeamCharter } from './team-charter-service'

export type AuthorityTier = 1 | 2 | 3

export interface AuthorityDomainSummary {
  ownerId: string
  tier: AuthorityTier
  escalationPath: string[]
  categories: Array<DecisionLedgerEntryRow['category']>
  decisions: number
  highRiskDecisions: number
  maxEscalationTier: number
  authorityBoundaries: string[]
}

export interface AuthorityException {
  id: string
  ownerId: string
  title: string
  severity: 'warn' | 'critical'
  reason: string
  resolution: string
}

export interface EscalationPolicyLevel {
  tier: AuthorityTier
  role: string
  scope: string
  exceptionRule: string
}

export interface AuthoritySummary {
  projectId: string
  status: 'BLOCKED' | 'READY'
  reason: string | null
  teamCharter: Pick<TeamCharterRow, 'authoritySummary' | 'ownerId' | 'teamName'> | null
  totalDecisions: number
  highRiskDecisions: number
  delegatedDecisions: number
  escalatedDecisions: number
  maxEscalationTier: number
  policy: EscalationPolicyLevel[]
  authorityTiers: Array<{ tier: AuthorityTier; owners: string[] }>
  exceptions: AuthorityException[]
  domains: AuthorityDomainSummary[]
}

export async function getAuthoritySummary(projectId: string): Promise<AuthoritySummary> {
  const project = await db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) })
  if (!project) {
    throw new Error(`Project not found: ${projectId}`)
  }

  const [teamCharter, ledgerReadiness, entries] = await Promise.all([
    getTeamCharter(projectId),
    getDecisionLedgerReadiness(projectId),
    listDecisionLedgerEntries(projectId),
  ])

  return summarizeAuthority(projectId, teamCharter, ledgerReadiness.status, entries)
}

export function summarizeAuthority(
  projectId: string,
  teamCharter: TeamCharterRow | undefined | null,
  ledgerStatus: 'BLOCKED' | 'READY',
  entries: DecisionLedgerEntryRow[],
): AuthoritySummary {
  if (!teamCharter) {
    return {
      projectId,
      status: 'BLOCKED',
      reason: 'Team charter is missing',
      teamCharter: null,
      totalDecisions: entries.length,
      highRiskDecisions: countHighRisk(entries),
      delegatedDecisions: countStatus(entries, 'DELEGATED'),
      escalatedDecisions: countStatus(entries, 'ESCALATED'),
      maxEscalationTier: maxEscalationTier(entries),
      policy: buildEscalationPolicy(),
      authorityTiers: [],
      exceptions: [],
      domains: [],
    }
  }

  const highRiskDecisions = countHighRisk(entries)
  const delegatedDecisions = countStatus(entries, 'DELEGATED')
  const escalatedDecisions = countStatus(entries, 'ESCALATED')
  const maxTier = maxEscalationTier(entries)
  const missingEvidence = ledgerStatus === 'BLOCKED' && entries.length > 0 && highRiskDecisions > 0 && entries.some((entry) => entry.riskLevel === 'high' && normalizeEvidence(entry.evidence).length === 0)
  const domains = summarizeDomains(entries)
  const exceptions = summarizeExceptions(entries, domains)
  const blockedByExceptions = exceptions.some((exception) => exception.severity === 'critical')

  return {
    projectId,
    status: ledgerStatus === 'READY' && !missingEvidence && !blockedByExceptions ? 'READY' : 'BLOCKED',
    reason: ledgerStatus === 'READY' && !missingEvidence && !blockedByExceptions
      ? null
      : blockedByExceptions
        ? exceptions.find((exception) => exception.severity === 'critical')?.reason ?? 'Authority escalation requires review'
      : ledgerStatus === 'BLOCKED' && entries.length === 0
        ? 'Decision ledger is empty'
        : 'Authority boundary is not fully evidenced',
    teamCharter: {
      authoritySummary: teamCharter.authoritySummary,
      ownerId: teamCharter.ownerId,
      teamName: teamCharter.teamName,
    },
    totalDecisions: entries.length,
    highRiskDecisions,
    delegatedDecisions,
    escalatedDecisions,
    maxEscalationTier: maxTier,
    policy: buildEscalationPolicy(),
    authorityTiers: buildAuthorityTiers(entries),
    exceptions,
    domains,
  }
}

function summarizeDomains(entries: DecisionLedgerEntryRow[]): AuthorityDomainSummary[] {
  return summarizeDomainBuckets(entries).map(({ ownerId, entries: ownerEntries }) => ({
    ownerId,
    tier: deriveAuthorityTier(ownerEntries),
    escalationPath: deriveEscalationPath(ownerEntries),
    categories: [...new Set(ownerEntries.map((entry) => entry.category))],
    decisions: ownerEntries.length,
    highRiskDecisions: countHighRisk(ownerEntries),
    maxEscalationTier: maxEscalationTier(ownerEntries),
    authorityBoundaries: ownerEntries.map((entry) => entry.authorityBoundary),
  }))
}

function summarizeDomainBuckets(entries: DecisionLedgerEntryRow[]): Array<{ ownerId: string; entries: DecisionLedgerEntryRow[] }> {
  const byOwner = new Map<string, DecisionLedgerEntryRow[]>()
  for (const entry of entries) {
    const bucket = byOwner.get(entry.ownerId) ?? []
    bucket.push(entry)
    byOwner.set(entry.ownerId, bucket)
  }

  return [...byOwner.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([ownerId, entries]) => ({ ownerId, entries }))
}

function summarizeExceptions(
  entries: DecisionLedgerEntryRow[],
  domains: AuthorityDomainSummary[],
): AuthorityException[] {
  const domainByOwner = new Map(domains.map((domain) => [domain.ownerId, domain]))
  const exceptions: AuthorityException[] = []

  for (const entry of entries) {
    const domain = domainByOwner.get(entry.ownerId)
    const domainTier = domain?.tier ?? 1

    if (entry.riskLevel === 'high' && entry.decisionStatus !== 'ESCALATED') {
      exceptions.push({
        id: `${entry.id}:high-risk-escalation`,
        ownerId: entry.ownerId,
        title: entry.title,
        severity: 'critical',
        reason: `High-risk decision "${entry.title}" must be escalated to tier 3`,
        resolution: 'Escalate the decision or record the exec approval evidence',
      })
    }

    if (entry.decisionStatus === 'DELEGATED' && domainTier < 2) {
      exceptions.push({
        id: `${entry.id}:delegation-tier`,
        ownerId: entry.ownerId,
        title: entry.title,
        severity: 'warn',
        reason: `Delegation for "${entry.title}" is below the lead tier`,
        resolution: 'Move the decision to a lead-tier owner or raise the escalation tier',
      })
    }
  }

  return exceptions
}

function buildAuthorityTiers(entries: DecisionLedgerEntryRow[]): Array<{ tier: AuthorityTier; owners: string[] }> {
  const buckets = new Map<AuthorityTier, Set<string>>([
    [1, new Set<string>()],
    [2, new Set<string>()],
    [3, new Set<string>()],
  ])
  for (const { ownerId, entries: ownerEntries } of summarizeDomainBuckets(entries)) {
    buckets.get(deriveAuthorityTier(ownerEntries))?.add(ownerId)
  }
  return [...buckets.entries()]
    .map(([tier, owners]) => ({ tier, owners: [...owners].sort() }))
    .filter((bucket) => bucket.owners.length > 0)
}

function buildEscalationPolicy(): EscalationPolicyLevel[] {
  return [
    {
      tier: 1,
      role: 'owner',
      scope: 'Low-risk scope and release decisions',
      exceptionRule: 'Escalate any medium or high risk decision',
    },
    {
      tier: 2,
      role: 'lead',
      scope: 'Medium-risk decisions and owner exceptions',
      exceptionRule: 'Escalate any high-risk decision or unresolved delegate',
    },
    {
      tier: 3,
      role: 'exec',
      scope: 'High-risk decisions and cross-team exceptions',
      exceptionRule: 'Executive sign-off required before readiness can become READY',
    },
  ]
}

function deriveAuthorityTier(entries: DecisionLedgerEntryRow[]): AuthorityTier {
  const highest = maxEscalationTier(entries)
  if (highest >= 3) return 3
  if (highest >= 2) return 2
  if (countHighRisk(entries) > 0) return 2
  return 1
}

function deriveEscalationPath(entries: DecisionLedgerEntryRow[]): string[] {
  const tier = deriveAuthorityTier(entries)
  if (tier === 1) return ['owner']
  if (tier === 2) return ['owner', 'lead']
  return ['owner', 'lead', 'exec']
}

function countHighRisk(entries: DecisionLedgerEntryRow[]) {
  return entries.filter((entry) => entry.riskLevel === 'high').length
}

function countStatus(entries: DecisionLedgerEntryRow[], status: DecisionLedgerEntryRow['decisionStatus']) {
  return entries.filter((entry) => entry.decisionStatus === status).length
}

function maxEscalationTier(entries: DecisionLedgerEntryRow[]) {
  return entries.reduce((max, entry) => Math.max(max, entry.escalationTier), 0)
}

function normalizeEvidence(value: string[] | null | undefined): string[] {
  return (value ?? []).map((item) => item.trim()).filter(Boolean)
}
