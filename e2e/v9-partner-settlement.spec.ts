import path from 'node:path'

import { expect, test } from '@playwright/test'
import { eq } from 'drizzle-orm'

process.env.AGENTHUB_DATA_DIR ??= path.resolve('.agenthub-data-e2e')

const BASE = 'http://localhost:3000'
const ORGANIZATION_ID = 'org-wp5-poc'
const PROJECT_ID = 'proj_wp5_poc'
const CONVERSATION_ID = 'conv_wp5_poc'
const PARTNER_NAME = 'Partner WP5'

test.describe('V9 partner settlement first slice', () => {
  test.beforeAll(async () => {
    await seedProject()
    await seedPartner()
    await seedSettlementRecord()
  })

  test('covers the gate matrix and main settlement path', async ({ page }) => {
    await expectLocked(page, '/v9/settlement?v8Commercialization=false&v8Federation=false&v9PartnerSettlement=false')
    await expectLocked(page, '/v9/settlement?v8Commercialization=true&v8Federation=false&v9PartnerSettlement=true')

    await page.goto(
      `/v9/settlement?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_ID}&v8Commercialization=true&v8Federation=true&v9PartnerSettlement=true`,
    )

    await expect(page.getByRole('heading', { name: /Partner Settlement, Reputation, and Renewal/i })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Settlement drafts' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Reputation' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Renewal' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Lifecycle feedback' })).toBeVisible()
    await expect(page.getByText(PARTNER_NAME, { exact: false }).first()).toBeVisible()

    await page.getByRole('tab', { name: 'Reputation' }).click()
    await expect(page.getByText('positive', { exact: false }).first()).toBeVisible()

    await page.getByRole('tab', { name: 'Renewal' }).click()
    await expect(page.getByText('renew', { exact: false }).first()).toBeVisible()

    const settlementApi = await page.request.get(
      `/api/v9/settlement?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_ID}&v8Commercialization=true&v8Federation=true&v9PartnerSettlement=true`,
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
      }
      settlementDrafts: Array<{ partnerName: string; settlementStatus: string }>
      reputationSignals: Array<{ signal: string }>
      renewalSignals: Array<{ signal: string }>
    }
    expect(body.summary.settlementDraftCount).toBeGreaterThanOrEqual(1)
    expect(body.summary.reputationSignalCount).toBeGreaterThanOrEqual(1)
    expect(body.summary.renewalSignalCount).toBeGreaterThanOrEqual(1)
    expect(body.summary.lifecycleFeedbackCount).toBeGreaterThanOrEqual(1)
    expect(body.settlementDrafts.some((draft) => draft.partnerName === PARTNER_NAME)).toBe(true)
    expect(body.reputationSignals.some((signal) => signal.signal === 'positive')).toBe(true)
    expect(body.renewalSignals.some((signal) => signal.signal === 'renew')).toBe(true)
  })
})

async function seedProject() {
  const agentId = await resolveAgentId()
  const now = Date.now()
  const { db, schema } = await loadDbModule()

  await db.delete(schema.settlementRecords).where(eq(schema.settlementRecords.projectId, PROJECT_ID)).run()
  await db.delete(schema.projectApprovals).where(eq(schema.projectApprovals.projectId, PROJECT_ID)).run()
  await db.delete(schema.projectTasks).where(eq(schema.projectTasks.projectId, PROJECT_ID)).run()
  await db.delete(schema.projectEvents).where(eq(schema.projectEvents.projectId, PROJECT_ID)).run()
  await db.delete(schema.conversations).where(eq(schema.conversations.id, CONVERSATION_ID)).run()
  await db.delete(schema.projects).where(eq(schema.projects.id, PROJECT_ID)).run()

  await db.insert(schema.conversations).values({
    id: CONVERSATION_ID,
    title: 'WP5 Settlement Conversation',
    mode: 'single',
    agentIds: [agentId],
    pinnedMessageIds: [],
    bookmarkedMessageIds: [],
    archived: false,
    fsWriteApprovalMode: 'review',
    projectId: PROJECT_ID,
    autoRetroEnabled: true,
    createdAt: now,
    updatedAt: now,
  }).run()

  await db.insert(schema.projects).values({
    id: PROJECT_ID,
    name: 'WP5 Settlement Project',
    goal: 'Exercise WP5 first slice',
    status: 'EXECUTING',
    statusReason: null,
    primaryConversationId: CONVERSATION_ID,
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

async function seedPartner() {
  const trustDomainResponse = await fetch(`${BASE}/api/v7/trust-domains`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: BASE,
      'x-org-id': ORGANIZATION_ID,
      'x-org-role': 'admin',
    },
    body: JSON.stringify({
      name: 'WP5 settlement trust domain',
      issuer: 'agenthub.local',
      audience: 'wp5-partners',
      identitySubject: 'workload/wp5-settlement',
      trustPolicy: '{"allow":["commercialization","federation"]}',
      status: 'active',
    }),
  })
  if (!trustDomainResponse.ok) {
    throw new Error(`Trust domain seed failed (${trustDomainResponse.status}): ${await trustDomainResponse.text()}`)
  }
  const trustDomainBody = (await trustDomainResponse.json()) as { domain: { id: string } }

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
      name: PARTNER_NAME,
      partnerType: 'external',
      sourceTrustDomainId: trustDomainBody.domain.id,
      contactRef: `${PARTNER_NAME.toLowerCase().replace(/\s+/g, '-') }@example.com`,
      notes: 'WP5 settlement e2e seed.',
    }),
  })
  if (!response.ok) {
    throw new Error(`Partner seed failed (${response.status}): ${await response.text()}`)
  }
  const body = (await response.json()) as { partner: { id: string } }
  const partnerId = body.partner.id

  for (const evidenceType of [
    'IDENTITY',
    'SECURITY_PROFILE',
    'DATA_HANDLING',
    'RUNTIME_CAPABILITY',
    'CONTACT',
    'INCIDENT_RESPONSE',
  ] as const) {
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
      allowedProjects: [PROJECT_ID],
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
      expiresAt: Date.now() + 86_400_000,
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

  return partnerId
}

async function seedSettlementRecord() {
  const now = Date.now()
  const { db, schema } = await loadDbModule()
  await db.insert(schema.settlementRecords).values({
    id: 'settlement_wp5_poc',
    organizationId: ORGANIZATION_ID,
    projectId: PROJECT_ID,
    meshRouteId: null,
    partnerName: PARTNER_NAME,
    usageWindowStartAt: now - 86_400_000,
    usageWindowEndAt: now,
    usageUnits: 4,
    currency: 'USD',
    amountMicros: 250000,
    evidenceRef: 'settlement:e2e:poc',
    status: 'draft',
    disputedAt: null,
    settledAt: null,
    createdAt: now - 1000,
    updatedAt: now - 500,
  }).run()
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
