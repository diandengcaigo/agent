import path from 'node:path'

import { expect, test } from '@playwright/test'
import { eq } from 'drizzle-orm'

process.env.AGENTHUB_DATA_DIR ??= path.resolve('.agenthub-data-e2e')

const BASE = 'http://localhost:3000'
const ORGANIZATION_ID = 'org-wp6'
const PROJECT_ID = 'proj_wp6_validation'
const CONVERSATION_ID = 'conv_wp6_validation'
const TRUST_DOMAIN_NAME = 'WP6 validation trust domain'

test.describe('V9 customer validation first slice', () => {
  test.beforeAll(async () => {
    await resetPocData()
    await seedProject(PROJECT_ID, CONVERSATION_ID, 'WP6 Validation Project')
    const trustDomainId = await seedTrustDomain()

    const partnerId = await seedPartner({
      name: 'Partner Validation Ready',
      trustDomainId,
      projectId: PROJECT_ID,
      evidenceTypes: [
        'IDENTITY',
        'SECURITY_PROFILE',
        'DATA_HANDLING',
        'RUNTIME_CAPABILITY',
        'CONTACT',
        'INCIDENT_RESPONSE',
      ],
      settlement: {
        id: 'settlement_wp6_ready',
        projectId: PROJECT_ID,
        partnerName: 'Partner Validation Ready',
        status: 'draft',
        evidenceRef: 'validation:e2e:ready',
        usageUnits: 5,
        amountMicros: 250000,
        disputedAt: null,
      },
    })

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
  })

  test('shows the validation projection and network operations summary', async ({ page }) => {
    await expectLocked(page, '/v9/validation?v8Commercialization=false&v8Federation=false&v9CustomerValidation=false')

    await page.goto(
      `/v9/validation?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_ID}&v8Commercialization=true&v8Federation=true&v9CustomerValidation=true`,
    )

    await expect(page.getByRole('heading', { name: /Customer Validation and Network Operations/i })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Validation records' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Partner feedback' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Capability adoption' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Evidence review' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Network operations' })).toBeVisible()
    await expect(page.getByText('Project: WP6 Validation Project', { exact: true }).first()).toBeVisible()

    const apiResponse = await page.request.get(
      `/api/v9/validation?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_ID}&v8Commercialization=true&v8Federation=true&v9CustomerValidation=true`,
      {
        headers: {
          'x-org-id': ORGANIZATION_ID,
          'x-org-role': 'admin',
        },
      },
    )
    expect(apiResponse.ok(), await apiResponse.text()).toBeTruthy()
    const body = (await apiResponse.json()) as { summary: { validationRecordCount: number; readyValidationCount: number } }
    expect(body.summary.validationRecordCount).toBeGreaterThanOrEqual(1)
    expect(body.summary.readyValidationCount).toBeGreaterThanOrEqual(0)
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
      audience: 'wp6-validation',
      identitySubject: 'workload/wp6-validation',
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
  await db.delete(schema.conversations).where(eq(schema.conversations.projectId, PROJECT_ID)).run()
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
      notes: 'WP6 validation POC seed.',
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

  return partnerId
}

async function resolveAgentId() {
  const { db } = await loadDbModule()
  const agents = await db.query.agents.findMany({ limit: 5 })
  const agent = agents.find((item) => item.name === 'E2E Mock') ?? agents[0]
  if (!agent) throw new Error('No agent available for WP6 validation seed')
  return agent.id
}

async function loadDbModule() {
  return import('../src/db/client')
}

async function expectLocked(page: import('@playwright/test').Page, path: string) {
  const response = await page.goto(path)
  expect(response?.ok() ?? false).toBe(true)
  await expect(page.getByRole('heading', { name: 'Validation route is locked', exact: true })).toBeVisible()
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
