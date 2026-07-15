import path from 'node:path'

import { expect, test } from '@playwright/test'
import { eq } from 'drizzle-orm'

process.env.AGENTHUB_DATA_DIR ??= path.resolve('.agenthub-data-e2e')

const BASE = 'http://localhost:3000'
const ORGANIZATION_ID = 'org-wp5-poc'
const PROJECT_WITH_COSTS = 'proj_default'
const PROJECT_WITHOUT_COSTS = 'proj_wp5_gap'
const CONVERSATION_WITH_COSTS = 'conv_wp5_poc_costs'
const CONVERSATION_WITHOUT_COSTS = 'conv_wp5_poc_gap'
const TRUST_DOMAIN_NAME = 'WP5 settlement trust domain'

const eligiblePartnerName = 'Partner Eligible'
const disputedPartnerName = 'Partner Disputed'
const suspendedPartnerName = 'Partner Suspended'
const capabilityPartnerName = 'Partner Capability Gap'
const gapPartnerName = 'Partner Missing Cost Lineage'
const revokedPartnerName = 'Partner Revoked'
const deprecatedPartnerName = 'Partner Deprecated'
const mismatchPartnerName = 'Partner Cost Mismatch'
const stalePartnerName = 'Partner Stale Attribution'
const expiredPartnerName = 'Partner Expired Approval'

let eligiblePartnerId = ''
let disputedPartnerId = ''
let suspendedPartnerId = ''
let capabilityPartnerId = ''
let gapPartnerId = ''
let revokedPartnerId = ''
let deprecatedPartnerId = ''
let mismatchPartnerId = ''
let stalePartnerId = ''
let expiredPartnerId = ''

test.describe('V9 partner settlement first POC', () => {
  test.beforeAll(async () => {
    await resetPocData()
    await seedProject(PROJECT_WITH_COSTS, CONVERSATION_WITH_COSTS, 'WP5 Settlement Project With Costs')
    await seedProject(PROJECT_WITHOUT_COSTS, CONVERSATION_WITHOUT_COSTS, 'WP5 Settlement Project Without Costs')
    const trustDomainId = await seedTrustDomain()

    eligiblePartnerId = await seedPartner({
      name: eligiblePartnerName,
      trustDomainId,
      projectId: PROJECT_WITH_COSTS,
      evidenceTypes: [
        'IDENTITY',
        'SECURITY_PROFILE',
        'DATA_HANDLING',
        'RUNTIME_CAPABILITY',
        'CONTACT',
        'INCIDENT_RESPONSE',
      ],
      settlement: {
        id: 'settlement_wp5_eligible',
        projectId: PROJECT_WITH_COSTS,
        partnerName: eligiblePartnerName,
        status: 'draft',
        evidenceRef: 'settlement:e2e:eligible',
        usageUnits: 4,
        amountMicros: 250000,
        disputedAt: null,
      },
    })

    disputedPartnerId = await seedPartner({
      name: disputedPartnerName,
      trustDomainId,
      projectId: PROJECT_WITH_COSTS,
      evidenceTypes: [
        'IDENTITY',
        'SECURITY_PROFILE',
        'DATA_HANDLING',
        'RUNTIME_CAPABILITY',
        'CONTACT',
        'INCIDENT_RESPONSE',
      ],
      settlement: {
        id: 'settlement_wp5_disputed',
        projectId: PROJECT_WITH_COSTS,
        partnerName: disputedPartnerName,
        status: 'disputed',
        evidenceRef: 'settlement:e2e:disputed',
        usageUnits: 6,
        amountMicros: 420000,
        disputedAt: Date.now(),
      },
    })

    suspendedPartnerId = await seedPartner({
      name: suspendedPartnerName,
      trustDomainId,
      projectId: PROJECT_WITH_COSTS,
      evidenceTypes: [
        'IDENTITY',
        'SECURITY_PROFILE',
        'DATA_HANDLING',
        'RUNTIME_CAPABILITY',
        'CONTACT',
        'INCIDENT_RESPONSE',
      ],
      settlement: {
        id: 'settlement_wp5_suspended',
        projectId: PROJECT_WITH_COSTS,
        partnerName: suspendedPartnerName,
        status: 'draft',
        evidenceRef: 'settlement:e2e:suspended',
        usageUnits: 2,
        amountMicros: 180000,
        disputedAt: null,
      },
    })
    await suspendPartner(suspendedPartnerId)

    capabilityPartnerId = await seedPartner({
      name: capabilityPartnerName,
      trustDomainId,
      projectId: PROJECT_WITH_COSTS,
      evidenceTypes: ['IDENTITY', 'SECURITY_PROFILE', 'DATA_HANDLING', 'CONTACT', 'INCIDENT_RESPONSE'],
      settlement: {
        id: 'settlement_wp5_capability',
        projectId: PROJECT_WITH_COSTS,
        partnerName: capabilityPartnerName,
        status: 'draft',
        evidenceRef: 'settlement:e2e:capability-gap',
        usageUnits: 5,
        amountMicros: 300000,
        disputedAt: null,
      },
    })

    gapPartnerId = await seedPartner({
      name: gapPartnerName,
      trustDomainId,
      projectId: PROJECT_WITHOUT_COSTS,
      evidenceTypes: [
        'IDENTITY',
        'SECURITY_PROFILE',
        'DATA_HANDLING',
        'RUNTIME_CAPABILITY',
        'CONTACT',
        'INCIDENT_RESPONSE',
      ],
      settlement: {
        id: 'settlement_wp5_gap',
        projectId: PROJECT_WITHOUT_COSTS,
        partnerName: gapPartnerName,
        status: 'draft',
        evidenceRef: 'settlement:e2e:missing-cost-lineage',
        usageUnits: 3,
        amountMicros: 210000,
        disputedAt: null,
      },
    })

    revokedPartnerId = await seedPartner({
      name: revokedPartnerName,
      trustDomainId,
      projectId: PROJECT_WITH_COSTS,
      evidenceTypes: [
        'IDENTITY',
        'SECURITY_PROFILE',
        'DATA_HANDLING',
        'RUNTIME_CAPABILITY',
        'CONTACT',
        'INCIDENT_RESPONSE',
      ],
      settlement: {
        id: 'settlement_wp5_revoked',
        projectId: PROJECT_WITH_COSTS,
        partnerName: revokedPartnerName,
        status: 'draft',
        evidenceRef: 'settlement:e2e:revoked',
        usageUnits: 5,
        amountMicros: 260000,
        disputedAt: null,
      },
    })
    await revokePartner(revokedPartnerId)

    deprecatedPartnerId = await seedPartner({
      name: deprecatedPartnerName,
      trustDomainId,
      projectId: PROJECT_WITH_COSTS,
      evidenceTypes: [
        'IDENTITY',
        'SECURITY_PROFILE',
        'DATA_HANDLING',
        'RUNTIME_CAPABILITY',
        'CONTACT',
        'INCIDENT_RESPONSE',
      ],
      settlement: {
        id: 'settlement_wp5_deprecated',
        projectId: PROJECT_WITH_COSTS,
        partnerName: deprecatedPartnerName,
        status: 'draft',
        evidenceRef: 'settlement:e2e:deprecated',
        usageUnits: 4,
        amountMicros: 280000,
        disputedAt: null,
      },
    })
    await markPartnerDeprecated(deprecatedPartnerId)

    mismatchPartnerId = await seedPartner({
      name: mismatchPartnerName,
      trustDomainId,
      projectId: PROJECT_WITH_COSTS,
      evidenceTypes: [
        'IDENTITY',
        'SECURITY_PROFILE',
        'DATA_HANDLING',
        'RUNTIME_CAPABILITY',
        'CONTACT',
        'INCIDENT_RESPONSE',
      ],
      settlement: {
        id: 'settlement_wp5_mismatch',
        projectId: PROJECT_WITH_COSTS,
        partnerName: mismatchPartnerName,
        status: 'draft',
        evidenceRef: 'settlement:e2e:cost-mismatch',
        usageUnits: 8,
        amountMicros: 900000,
        disputedAt: null,
      },
    })

    stalePartnerId = await seedPartner({
      name: stalePartnerName,
      trustDomainId,
      projectId: PROJECT_WITH_COSTS,
      evidenceTypes: [
        'IDENTITY',
        'SECURITY_PROFILE',
        'DATA_HANDLING',
        'RUNTIME_CAPABILITY',
        'CONTACT',
        'INCIDENT_RESPONSE',
      ],
      settlement: {
        id: 'settlement_wp5_stale',
        projectId: PROJECT_WITH_COSTS,
        partnerName: stalePartnerName,
        status: 'draft',
        evidenceRef: 'settlement:e2e:stale-attribution',
        usageUnits: 6,
        amountMicros: 340000,
        disputedAt: null,
      },
    })
    await makeSettlementStale('settlement_wp5_stale')

    expiredPartnerId = await seedPartner({
      name: expiredPartnerName,
      trustDomainId,
      projectId: PROJECT_WITH_COSTS,
      evidenceTypes: [
        'IDENTITY',
        'SECURITY_PROFILE',
        'DATA_HANDLING',
        'RUNTIME_CAPABILITY',
        'CONTACT',
        'INCIDENT_RESPONSE',
      ],
      settlement: {
        id: 'settlement_wp5_expired',
        projectId: PROJECT_WITH_COSTS,
        partnerName: expiredPartnerName,
        status: 'draft',
        evidenceRef: 'settlement:e2e:expired-approval',
        usageUnits: 7,
        amountMicros: 310000,
        disputedAt: null,
      },
    })
    await expirePartnerCredential(expiredPartnerId)
  })

  test('shows evidence-backed settlement traces and explicit blockers', async ({ page }) => {
    await expectLocked(page, '/v9/settlement?v8Commercialization=false&v8Federation=false&v9PartnerSettlement=false')
    await expectLocked(page, '/v9/settlement?v8Commercialization=true&v8Federation=false&v9PartnerSettlement=true')

    await page.goto(
      `/v9/settlement?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_WITH_COSTS}&partnerId=${encodeURIComponent(eligiblePartnerId)}&settlementDraftId=settlement_wp5_eligible&v8Commercialization=true&v8Federation=true&v9PartnerSettlement=true`,
    )

    await expect(page.getByRole('heading', { name: /Partner Settlement, Reputation, and Renewal/i })).toBeVisible()
    await expect(page.getByText('Evidence-backed settlement rationale', { exact: false })).toBeVisible()
    await expect(page.getByText('Eligible drafts', { exact: false })).toBeVisible()
    await expect(page.getByText('cost-lineage:')).toBeVisible()
    await expect(page.getByText('settlement:settlement_wp5_eligible', { exact: true })).toBeVisible()

    await page.goto(
      `/v9/settlement?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_WITH_COSTS}&partnerId=${encodeURIComponent(disputedPartnerId)}&settlementDraftId=settlement_wp5_disputed&v8Commercialization=true&v8Federation=true&v9PartnerSettlement=true`,
    )
    await expect(page.getByText('Disputed usage requires review', { exact: true })).toBeVisible()

    await page.goto(
      `/v9/settlement?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_WITH_COSTS}&partnerId=${encodeURIComponent(suspendedPartnerId)}&settlementDraftId=settlement_wp5_suspended&v8Commercialization=true&v8Federation=true&v9PartnerSettlement=true`,
    )
    await expect(page.getByText('Partner is suspended', { exact: true })).toBeVisible()

    await page.goto(
      `/v9/settlement?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_WITH_COSTS}&partnerId=${encodeURIComponent(capabilityPartnerId)}&settlementDraftId=settlement_wp5_capability&v8Commercialization=true&v8Federation=true&v9PartnerSettlement=true`,
    )
    await expect(page.getByText('Runtime capability evidence is not approved', { exact: true })).toBeVisible()

    await page.goto(
      `/v9/settlement?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_WITHOUT_COSTS}&partnerId=${encodeURIComponent(gapPartnerId)}&settlementDraftId=settlement_wp5_gap&v8Commercialization=true&v8Federation=true&v9PartnerSettlement=true`,
    )
    await expect(page.getByText('Missing cost lineage from WP4 attribution records', { exact: true })).toBeVisible()

    const settlementApi = await page.request.get(
      `/api/v9/settlement?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_WITH_COSTS}&v8Commercialization=true&v8Federation=true&v9PartnerSettlement=true`,
      {
        headers: {
          'x-org-id': ORGANIZATION_ID,
          'x-org-role': 'admin',
        },
      },
    )
    expect(settlementApi.ok(), await settlementApi.text()).toBeTruthy()
    const body = (await settlementApi.json()) as {
      summary: {
        settlementDraftCount: number
        reputationSignalCount: number
        renewalSignalCount: number
        lifecycleFeedbackCount: number
        eligibleSettlementCount: number
        reviewRequiredSettlementCount: number
        blockedSettlementCount: number
        revokedSettlementCount: number
        deprecatedCapabilitySettlementCount: number
        costEvidenceMismatchCount: number
        staleAttributionSettlementCount: number
        expiredApprovalCount: number
      }
      settlementDrafts: Array<{ partnerName: string; settlementStatus: string; eligibilityStatus: string }>
      reputationSignals: Array<{ signal: string }>
      renewalSignals: Array<{ signal: string }>
    }
    expect(body.summary.settlementDraftCount).toBeGreaterThanOrEqual(1)
    expect(body.summary.reputationSignalCount).toBeGreaterThanOrEqual(1)
    expect(body.summary.renewalSignalCount).toBeGreaterThanOrEqual(1)
    expect(body.summary.lifecycleFeedbackCount).toBeGreaterThanOrEqual(1)
    expect(body.summary.eligibleSettlementCount).toBeGreaterThanOrEqual(1)
    expect(body.summary.reviewRequiredSettlementCount).toBeGreaterThanOrEqual(1)
    expect(body.summary.blockedSettlementCount).toBeGreaterThanOrEqual(1)
    expect(body.summary.revokedSettlementCount).toBeGreaterThanOrEqual(1)
    expect(body.summary.deprecatedCapabilitySettlementCount).toBeGreaterThanOrEqual(1)
    expect(body.summary.costEvidenceMismatchCount).toBeGreaterThanOrEqual(1)
    expect(body.summary.staleAttributionSettlementCount).toBeGreaterThanOrEqual(1)
    expect(body.summary.expiredApprovalCount).toBeGreaterThanOrEqual(1)
    expect(body.settlementDrafts.some((draft) => draft.partnerName === eligiblePartnerName && draft.eligibilityStatus === 'eligible')).toBe(true)
    expect(body.settlementDrafts.some((draft) => draft.partnerName === disputedPartnerName && draft.eligibilityStatus !== 'eligible')).toBe(true)
    expect(body.reputationSignals.some((signal) => signal.signal === 'positive' || signal.signal === 'watch' || signal.signal === 'negative')).toBe(true)
    expect(body.renewalSignals.some((signal) => signal.signal === 'renew' || signal.signal === 'monitor' || signal.signal === 'block')).toBe(true)

    await page.goto(
      `/v9/settlement?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_WITH_COSTS}&partnerId=${encodeURIComponent(revokedPartnerId)}&settlementDraftId=settlement_wp5_revoked&reputationSignalId=reputation:${revokedPartnerId}&renewalSignalId=renewal:${revokedPartnerId}&v8Commercialization=true&v8Federation=true&v9PartnerSettlement=true`,
    )
    await expect(page.getByText('Partner is revoked', { exact: true })).toBeVisible()
    await expect(page.getByText('Partner credential is revoked', { exact: true })).toBeVisible()

    await page.goto(
      `/v9/settlement?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_WITH_COSTS}&partnerId=${encodeURIComponent(deprecatedPartnerId)}&settlementDraftId=settlement_wp5_deprecated&v8Commercialization=true&v8Federation=true&v9PartnerSettlement=true`,
    )
    await expect(page.getByText('Capability is deprecated', { exact: true })).toBeVisible()

    await page.goto(
      `/v9/settlement?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_WITH_COSTS}&partnerId=${encodeURIComponent(mismatchPartnerId)}&settlementDraftId=settlement_wp5_mismatch&v8Commercialization=true&v8Federation=true&v9PartnerSettlement=true`,
    )
    await expect(page.getByText('Cost evidence mismatch', { exact: true })).toBeVisible()

    await page.goto(
      `/v9/settlement?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_WITH_COSTS}&partnerId=${encodeURIComponent(stalePartnerId)}&settlementDraftId=settlement_wp5_stale&v8Commercialization=true&v8Federation=true&v9PartnerSettlement=true`,
    )
    await expect(page.getByText('Stale attribution', { exact: true })).toBeVisible()

    await page.goto(
      `/v9/settlement?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_WITH_COSTS}&partnerId=${encodeURIComponent(expiredPartnerId)}&settlementDraftId=settlement_wp5_expired&v8Commercialization=true&v8Federation=true&v9PartnerSettlement=true`,
    )
    await expect(page.getByText('Partner approval has expired', { exact: true })).toBeVisible()
  })
})

async function seedTrustDomain() {
  const response = await fetch(`${BASE}/api/v7/trust-domains`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: BASE,
      'x-org-id': ORGANIZATION_ID,
      'x-org-role': 'admin',
    },
    body: JSON.stringify({
      name: TRUST_DOMAIN_NAME,
      issuer: 'agenthub.local',
      audience: 'wp5-partners',
      identitySubject: 'workload/wp5-settlement',
      trustPolicy: '{"allow":["commercialization","federation"]}',
      status: 'active',
    }),
  })
  if (!response.ok) {
    throw new Error(`Trust domain seed failed (${response.status}): ${await response.text()}`)
  }
  const body = (await response.json()) as { domain: { id: string } }
  return body.domain.id
}

async function resetPocData() {
  const { db, schema } = await loadDbModule()
  await db.delete(schema.settlementRecords).where(eq(schema.settlementRecords.organizationId, ORGANIZATION_ID)).run()
  await db.delete(schema.federationPartnerEvidence).where(eq(schema.federationPartnerEvidence.organizationId, ORGANIZATION_ID)).run()
  await db.delete(schema.federationBoundaries).where(eq(schema.federationBoundaries.organizationId, ORGANIZATION_ID)).run()
  await db.delete(schema.federationCredentials).where(eq(schema.federationCredentials.organizationId, ORGANIZATION_ID)).run()
  await db.delete(schema.federationPartners).where(eq(schema.federationPartners.organizationId, ORGANIZATION_ID)).run()
  await db.delete(schema.projects).where(eq(schema.projects.ownerId, ORGANIZATION_ID)).run()
  await db.delete(schema.conversations).where(eq(schema.conversations.projectId, PROJECT_WITH_COSTS)).run()
  await db.delete(schema.conversations).where(eq(schema.conversations.projectId, PROJECT_WITHOUT_COSTS)).run()
}

async function seedProject(projectId: string, conversationId: string, title: string) {
  const { db, schema } = await loadDbModule()
  const agentId = await resolveAgentId()
  const now = Date.now()

  await db.delete(schema.settlementRecords).where(eq(schema.settlementRecords.projectId, projectId)).run()
  await db.delete(schema.projectApprovals).where(eq(schema.projectApprovals.projectId, projectId)).run()
  await db.delete(schema.projectTasks).where(eq(schema.projectTasks.projectId, projectId)).run()
  await db.delete(schema.projectEvents).where(eq(schema.projectEvents.projectId, projectId)).run()
  await db.delete(schema.conversations).where(eq(schema.conversations.id, conversationId)).run()
  await db.delete(schema.projects).where(eq(schema.projects.id, projectId)).run()

  await db.insert(schema.conversations).values({
    id: conversationId,
    title,
    mode: 'single',
    agentIds: [agentId],
    pinnedMessageIds: [],
    bookmarkedMessageIds: [],
    archived: false,
    fsWriteApprovalMode: 'review',
    projectId,
    autoRetroEnabled: true,
    createdAt: now,
    updatedAt: now,
  }).run()

  await db.insert(schema.projects).values({
    id: projectId,
    name: title,
    goal: title,
    status: 'EXECUTING',
    statusReason: null,
    primaryConversationId: conversationId,
    workspaceId: null,
    ownerId: ORGANIZATION_ID,
    autonomyLevel: 1,
    budgetTokens: null,
    budgetCostMicros: null,
    spentTokens: 0,
    spentCostMicros: 0,
    version: 1,
    createdAt: now,
    updatedAt: now,
  }).run()
}

async function seedPartner(input: {
  name: string
  trustDomainId: string
  projectId: string
  evidenceTypes: Array<'IDENTITY' | 'SECURITY_PROFILE' | 'DATA_HANDLING' | 'RUNTIME_CAPABILITY' | 'CONTACT' | 'INCIDENT_RESPONSE'>
  settlement: {
    id: string
    projectId: string
    partnerName: string
    status: 'draft' | 'issued' | 'pending' | 'settled' | 'disputed'
    evidenceRef: string | null
    usageUnits: number
    amountMicros: number
    disputedAt: number | null
  }
  credentialExpiresAt?: number
  trustDecisionReason?: string
}) {
  const { db, schema } = await loadDbModule()
  const response = await fetch(`${BASE}/api/v8/federation/partners`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: BASE,
      'x-org-id': ORGANIZATION_ID,
      'x-org-role': 'admin',
    },
    body: JSON.stringify({
      organizationId: ORGANIZATION_ID,
      role: 'admin',
      name: input.name,
      partnerType: 'external',
      sourceTrustDomainId: input.trustDomainId,
      contactRef: `${input.name.toLowerCase().replace(/\s+/g, '-') }@example.com`,
      notes: 'WP5 settlement POC seed.',
    }),
  })
  if (!response.ok) {
    throw new Error(`Partner seed failed (${response.status}): ${await response.text()}`)
  }
  const body = (await response.json()) as { partner: { id: string } }
  const partnerId = body.partner.id

  for (const evidenceType of input.evidenceTypes) {
    await postJson(
      `/api/v8/federation/partners/${encodeURIComponent(partnerId)}/evidence`,
      {
        organizationId: ORGANIZATION_ID,
        role: 'admin',
        evidenceType,
        sourceRef: `partner-evidence://${partnerId}/${evidenceType.toLowerCase()}`,
        checksum: `${partnerId}-${evidenceType.toLowerCase()}`,
        verificationStatus: 'verified',
      },
      'POST',
      { 'x-org-id': ORGANIZATION_ID, 'x-org-role': 'admin' },
    )
  }

  await postJson(
    `/api/v8/federation/partners/${encodeURIComponent(partnerId)}/boundary`,
    {
      organizationId: ORGANIZATION_ID,
      role: 'admin',
      allowedOrganizations: [ORGANIZATION_ID],
      allowedProjects: [input.projectId],
      allowedCapabilities: ['commercialization:read'],
      allowedTools: ['workspace:read'],
      dataClassification: 'internal',
      rateLimitProfile: 'standard',
      approvalProfile: 'human-confirmation',
    },
    'POST',
    { 'x-org-id': ORGANIZATION_ID, 'x-org-role': 'admin' },
  )
  await postJson(
    `/api/v8/federation/partners/${encodeURIComponent(partnerId)}/credentials`,
    {
      organizationId: ORGANIZATION_ID,
      role: 'admin',
      credentialType: 'restricted',
      scopeHash: `${partnerId}-scope`,
      expiresAt: input.credentialExpiresAt ?? Date.now() + 86_400_000,
    },
    'POST',
    { 'x-org-id': ORGANIZATION_ID, 'x-org-role': 'admin' },
  )
  await postJson(
    `/api/v8/federation/partners/${encodeURIComponent(partnerId)}/review`,
    {
      organizationId: ORGANIZATION_ID,
      role: 'admin',
    },
    'POST',
    { 'x-org-id': ORGANIZATION_ID, 'x-org-role': 'admin' },
  )

  await db.insert(schema.settlementRecords).values({
    id: input.settlement.id,
    organizationId: ORGANIZATION_ID,
    projectId: input.settlement.projectId,
    meshRouteId: null,
    partnerName: input.settlement.partnerName,
    usageWindowStartAt: Date.now() - 86_400_000,
    usageWindowEndAt: Date.now(),
    usageUnits: input.settlement.usageUnits,
    currency: 'USD',
    amountMicros: input.settlement.amountMicros,
    evidenceRef: input.settlement.evidenceRef,
    status: input.settlement.status,
    disputedAt: input.settlement.disputedAt,
    settledAt: null,
    createdAt: Date.now() - 1000,
    updatedAt: Date.now() - 500,
  }).run()

  if (input.trustDecisionReason) {
    await db.update(schema.federationPartners).set({
      trustDecisionReason: input.trustDecisionReason,
      updatedAt: Date.now(),
    }).where(eq(schema.federationPartners.id, partnerId)).run()
  }

  return partnerId
}

async function suspendPartner(partnerId: string) {
  const { db, schema } = await loadDbModule()
  const now = Date.now()
  await db.update(schema.federationPartners).set({
    status: 'SUSPENDED',
    suspendedAt: now,
    updatedAt: now,
  }).where(eq(schema.federationPartners.id, partnerId)).run()
  await db.update(schema.federationCredentials).set({
    status: 'suspended',
    updatedAt: now,
  }).where(eq(schema.federationCredentials.partnerId, partnerId)).run()
}

async function revokePartner(partnerId: string) {
  const { db, schema } = await loadDbModule()
  const now = Date.now()
  await db.update(schema.federationPartners).set({
    status: 'REVOKED',
    revokedAt: now,
    updatedAt: now,
  }).where(eq(schema.federationPartners.id, partnerId)).run()
  await db.update(schema.federationCredentials).set({
    status: 'revoked',
    revokedAt: now,
    updatedAt: now,
  }).where(eq(schema.federationCredentials.partnerId, partnerId)).run()
}

async function markPartnerDeprecated(partnerId: string) {
  const { db, schema } = await loadDbModule()
  await db.update(schema.federationPartners).set({
    trustDecisionReason: 'Capability version deprecated',
    trustDecision: 'WARN',
    updatedAt: Date.now(),
  }).where(eq(schema.federationPartners.id, partnerId)).run()
}

async function expirePartnerCredential(partnerId: string) {
  const { db, schema } = await loadDbModule()
  const now = Date.now()
  await db.update(schema.federationCredentials).set({
    status: 'expired',
    expiresAt: now - 1000,
    updatedAt: now,
  }).where(eq(schema.federationCredentials.partnerId, partnerId)).run()
}

async function makeSettlementStale(settlementId: string) {
  const { db, schema } = await loadDbModule()
  const now = Date.now()
  await db.update(schema.settlementRecords).set({
    updatedAt: now - 5 * 24 * 60 * 60 * 1000,
  }).where(eq(schema.settlementRecords.id, settlementId)).run()
}

async function resolveAgentId() {
  const { db } = await loadDbModule()
  const agents = await db.query.agents.findMany({ limit: 5 })
  const agent = agents.find((item) => item.name === 'E2E Mock') ?? agents[0]
  if (!agent) throw new Error('No agent available for WP5 POC seed')
  return agent.id
}

async function loadDbModule() {
  return import('../src/db/client')
}

async function expectLocked(page: import('@playwright/test').Page, path: string) {
  const response = await page.goto(path)
  expect(response?.ok() ?? false).toBe(true)
  await expect(page.getByRole('heading', { name: 'Settlement route is locked', exact: true })).toBeVisible()
}

async function postJson(
  url: string,
  body: Record<string, unknown>,
  method: 'POST' | 'PATCH' = 'POST',
  extraHeaders: Record<string, string> = {},
) {
  return fetch(new URL(url, BASE), {
    method,
    headers: {
      'content-type': 'application/json',
      origin: BASE,
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  })
}
