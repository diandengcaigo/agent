import path from 'node:path'

import { eq } from 'drizzle-orm'
import { expect, test } from '@playwright/test'

process.env.AGENTHUB_DATA_DIR ??= path.resolve('.agenthub-data-e2e')

const BASE = 'http://localhost:3000'
const ORGANIZATION_ID = 'org-wp4-poc'
const PROJECT_ID = 'proj_default'
const CONVERSATION_ID = 'conv_wp4_poc'
const TASK_ID = 'task_wp4_poc'
const APPROVAL_ID = 'approval_wp4_poc'
const DISPATCH_ID = 'dispatch_wp4_poc'
const ARTIFACT_ID = 'artifact_wp4_poc'
const PROVENANCE_ID = 'provenance_wp4_poc'
const TASK_EVENT_ID = 'event_wp4_poc'
const PARTNER_NAME = 'Partner WP4'
const PARTNER_ORG_ID = ORGANIZATION_ID
const CAPABILITY_ID = 'cap-wp4-poc'
const CAPABILITY_VERSION = '1.0.0'
const USAGE_EVENT_ID = `usage:dispatch:${DISPATCH_ID}`
const BUDGET_DECISION_ID = 'budget-decision:bud_default'
const ATTRIBUTION_ID = 'attribution:cost_001'
const LINEAGE_ID = `lineage:${USAGE_EVENT_ID}`

let seededPartnerId = ''

test.describe('V9 cost boundary first POC', () => {
  test.beforeAll(async () => {
    await seedWp4Project()
    seededPartnerId = await seedFederationPartner()
  })

  test('covers the main projection path with verified binding and details', async ({ page }) => {
    await setBudgetLimit(1_000_000)

    await page.goto(
      `/v9/cost?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_ID}&v8Commercialization=true&v9CostBoundary=true&usageEventId=${encodeURIComponent(USAGE_EVENT_ID)}&budgetId=${encodeURIComponent(BUDGET_DECISION_ID)}&attributionId=${encodeURIComponent(ATTRIBUTION_ID)}&lineageId=${encodeURIComponent(LINEAGE_ID)}`,
    )

    await expect(page.getByRole('heading', { name: /Usage Metering, Budget Control, and Cost Attribution/i })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Usage events' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Budget decisions' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Cost attribution' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Lineage' })).toBeVisible()

    await page.getByRole('tab', { name: 'Usage events' }).click()
    await expect(page.getByText('Binding key', { exact: false })).toBeVisible()
    await expect(page.getByText('Binding', { exact: false }).first()).toBeVisible()
    await expect(page.getByText('Budget check', { exact: false })).toBeVisible()

    await page.getByRole('tab', { name: 'Budget decisions' }).click()
    await expect(page.getByText('Check status', { exact: false })).toBeVisible()
    await expect(page.getByText('within_budget', { exact: false }).first()).toBeVisible()

    await page.getByRole('tab', { name: 'Cost attribution' }).click()

    await page.getByRole('tab', { name: 'Lineage' }).click()

    const usageApi = await page.request.get(
      `/api/v9/cost/usage/${encodeURIComponent(USAGE_EVENT_ID)}?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_ID}&v8Commercialization=true&v9CostBoundary=true&usageEventId=${encodeURIComponent(USAGE_EVENT_ID)}`,
      {
        headers: {
          'x-org-id': ORGANIZATION_ID,
          'x-org-role': 'admin',
        },
      },
    )
    expect(usageApi.ok(), await usageApi.text()).toBeTruthy()
    const usageBody = (await usageApi.json()) as {
      usageEvent: {
        id: string
        bindingStatus: string
        budgetCheckStatus: string
        measurementStatus: string
        measurementIssues: string[]
        partnerId: string | null
      }
    }
    expect(usageBody.usageEvent.id).toBe(USAGE_EVENT_ID)
    expect(usageBody.usageEvent.bindingStatus).toBe('bound')
    expect(usageBody.usageEvent.budgetCheckStatus).toBe('accepted')
    expect(usageBody.usageEvent.measurementStatus).toBe('consistent')
    expect(usageBody.usageEvent.measurementIssues).toEqual([])
    expect(usageBody.usageEvent.partnerId).toBe(seededPartnerId)

    const budgetApi = await page.request.get(
      `/api/v9/cost/budgets?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_ID}&v8Commercialization=true&v9CostBoundary=true&budgetId=${encodeURIComponent(BUDGET_DECISION_ID)}`,
      {
        headers: {
          'x-org-id': ORGANIZATION_ID,
          'x-org-role': 'admin',
        },
      },
    )
    expect(budgetApi.ok(), await budgetApi.text()).toBeTruthy()
    const budgetBody = (await budgetApi.json()) as {
      selectedBudgetDecision: {
        id: string
        budgetCheckStatus: string
        decision: string
      } | null
    }
    expect(budgetBody.selectedBudgetDecision?.id).toBe(BUDGET_DECISION_ID)
    expect(budgetBody.selectedBudgetDecision?.budgetCheckStatus).toBe('accepted')
    expect(budgetBody.selectedBudgetDecision?.decision).toBe('within_budget')

    const attributionApi = await page.request.get(
      `/api/v9/cost/attribution/${encodeURIComponent(ATTRIBUTION_ID)}?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_ID}&v8Commercialization=true&v9CostBoundary=true&attributionId=${encodeURIComponent(ATTRIBUTION_ID)}`,
      {
        headers: {
          'x-org-id': ORGANIZATION_ID,
          'x-org-role': 'admin',
        },
      },
    )
    expect(attributionApi.ok(), await attributionApi.text()).toBeTruthy()
    const attributionBody = (await attributionApi.json()) as {
      attribution: {
        id: string
        attributionStatus: string
        calculationEvidenceRef: string
        measurementStatus: string
        measurementIssues: string[]
      }
    }
    expect(attributionBody.attribution.id).toBe(ATTRIBUTION_ID)
    expect(attributionBody.attribution.attributionStatus).toBe('verified')
    expect(attributionBody.attribution.calculationEvidenceRef).toContain('cost:cost_001')
    expect(attributionBody.attribution.measurementStatus).toBe('consistent')
    expect(attributionBody.attribution.measurementIssues).toEqual([])

    const lineageApi = await page.request.get(
      `/api/v9/cost/lineage/${encodeURIComponent(LINEAGE_ID)}?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_ID}&v8Commercialization=true&v9CostBoundary=true&lineageId=${encodeURIComponent(LINEAGE_ID)}`,
      {
        headers: {
          'x-org-id': ORGANIZATION_ID,
          'x-org-role': 'admin',
        },
      },
    )
    expect(lineageApi.ok(), await lineageApi.text()).toBeTruthy()
    const lineageBody = (await lineageApi.json()) as {
      lineage: {
        id: string
        chainRefs: string[]
        auditRefs: string[]
        disputeStatus: string
        disputeIssues: string[]
      }
    }
    expect(lineageBody.lineage.id).toBe(LINEAGE_ID)
    expect(lineageBody.lineage.chainRefs).toContain(`usage:${USAGE_EVENT_ID}`)
    expect(lineageBody.lineage.auditRefs.length).toBeGreaterThan(0)
    expect(lineageBody.lineage.disputeStatus).toBe('traceable')
    expect(lineageBody.lineage.disputeIssues).toEqual([])
  })

  test('rejects over-budget projections and conflicting org scopes', async ({ page }) => {
    await setBudgetLimit(100_000)

    await page.goto(
      `/v9/cost?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_ID}&v8Commercialization=true&v9CostBoundary=true&usageEventId=${encodeURIComponent(USAGE_EVENT_ID)}`,
    )

    const usageApi = await page.request.get(
      `/api/v9/cost/usage/${encodeURIComponent(USAGE_EVENT_ID)}?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_ID}&v8Commercialization=true&v9CostBoundary=true&usageEventId=${encodeURIComponent(USAGE_EVENT_ID)}`,
      {
        headers: {
          'x-org-id': ORGANIZATION_ID,
          'x-org-role': 'admin',
        },
      },
    )
    expect(usageApi.ok(), await usageApi.text()).toBeTruthy()
    const usageBody = (await usageApi.json()) as {
      usageEvent: {
        id: string
        budgetCheckStatus: string
        budgetCheckReason: string
        measurementStatus: string
        measurementIssues: string[]
      }
    }
    expect(usageBody.usageEvent.id).toBe(USAGE_EVENT_ID)
    expect(usageBody.usageEvent.budgetCheckStatus).toBe('rejected')
    expect(usageBody.usageEvent.budgetCheckReason).toContain('Budget limit exhausted')
    expect(usageBody.usageEvent.measurementStatus).toBe('review_required')
    expect(usageBody.usageEvent.measurementIssues.length).toBeGreaterThan(0)

    const budgetApi = await page.request.get(
      `/api/v9/cost/budgets?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_ID}&v8Commercialization=true&v9CostBoundary=true&budgetId=${encodeURIComponent(BUDGET_DECISION_ID)}`,
      {
        headers: {
          'x-org-id': ORGANIZATION_ID,
          'x-org-role': 'admin',
        },
      },
    )
    expect(budgetApi.ok(), await budgetApi.text()).toBeTruthy()
    const budgetBody = (await budgetApi.json()) as {
      selectedBudgetDecision: {
        id: string
        decision: string
        budgetCheckStatus: string
      } | null
    }
    expect(budgetBody.selectedBudgetDecision?.id).toBe(BUDGET_DECISION_ID)
    expect(budgetBody.selectedBudgetDecision?.decision).toBe('blocked_by_policy')
    expect(budgetBody.selectedBudgetDecision?.budgetCheckStatus).toBe('rejected')

    const lineageApi = await page.request.get(
      `/api/v9/cost/lineage/${encodeURIComponent(LINEAGE_ID)}?orgId=${ORGANIZATION_ID}&role=admin&projectId=${PROJECT_ID}&v8Commercialization=true&v9CostBoundary=true&lineageId=${encodeURIComponent(LINEAGE_ID)}`,
      {
        headers: {
          'x-org-id': ORGANIZATION_ID,
          'x-org-role': 'admin',
        },
      },
    )
    expect(lineageApi.ok(), await lineageApi.text()).toBeTruthy()
    const lineageBody = (await lineageApi.json()) as {
      lineage: {
        disputeStatus: string
        disputeIssues: string[]
      }
    }
    expect(lineageBody.lineage.disputeStatus).toBe('review_required')
    expect(lineageBody.lineage.disputeIssues.length).toBeGreaterThan(0)

    const conflict = await page.request.get(
      `/api/v9/cost?orgId=org-wp4-other&role=admin&projectId=${PROJECT_ID}&v8Commercialization=true&v9CostBoundary=true`,
      {
        headers: {
          'x-org-id': ORGANIZATION_ID,
          'x-org-role': 'admin',
        },
      },
    )
    expect(conflict.status()).toBe(403)
    expect(await conflict.json()).toEqual({ error: 'Organization scope mismatch' })
  })
})

async function seedWp4Project() {
  const agentId = await resolveAgentId()
  const now = Date.now()
  const { db, schema } = await loadDbModule()

  await db.delete(schema.taskEvents).where(eq(schema.taskEvents.conversationId, CONVERSATION_ID)).run()
  await db.delete(schema.artifactProvenance).where(eq(schema.artifactProvenance.conversationId, CONVERSATION_ID)).run()
  await db.delete(schema.dispatchTasks).where(eq(schema.dispatchTasks.conversationId, CONVERSATION_ID)).run()
  await db.delete(schema.artifacts).where(eq(schema.artifacts.conversationId, CONVERSATION_ID)).run()
  await db.delete(schema.projectApprovals).where(eq(schema.projectApprovals.projectId, PROJECT_ID)).run()
  await db.delete(schema.projectTasks).where(eq(schema.projectTasks.projectId, PROJECT_ID)).run()
  await db.delete(schema.projectEvents).where(eq(schema.projectEvents.projectId, PROJECT_ID)).run()
  await db.delete(schema.conversations).where(eq(schema.conversations.id, CONVERSATION_ID)).run()
  await db.delete(schema.projects).where(eq(schema.projects.id, PROJECT_ID)).run()

  await db.insert(schema.conversations).values({
    id: CONVERSATION_ID,
    title: 'WP4 Cost Boundary Conversation',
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
    name: 'WP4 Cost Boundary Project',
    goal: 'Exercise WP4 first POC',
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

  await db.insert(schema.projectTasks).values({
    id: TASK_ID,
    projectId: PROJECT_ID,
    title: 'Run WP4 first slice',
    description: 'Exercise usage, budget, attribution, and lineage projection.',
    status: 'COMPLETED',
    kind: 'implementation',
    assigneeAgentId: agentId,
    role: 'developer',
    acceptanceCriteria: JSON.stringify(['usage projection', 'budget projection', 'attribution projection']),
    expectedArtifacts: JSON.stringify(['artifact:report']),
    leaseOwner: null,
    leaseExpiresAt: null,
    version: 1,
    createdAt: now - 3_000,
    updatedAt: now - 1_500,
    completedAt: now - 1_500,
  }).run()

  await db.insert(schema.projectApprovals).values({
    id: APPROVAL_ID,
    projectId: PROJECT_ID,
    taskId: TASK_ID,
    status: 'APPROVED',
    riskLevel: 'medium',
    request: {
      callerOrganizationId: ORGANIZATION_ID,
      providerOrganizationId: PARTNER_ORG_ID,
      providerPartnerLabel: PARTNER_NAME,
      approvedCapabilityId: CAPABILITY_ID,
      approvedCapabilityVersion: CAPABILITY_VERSION,
      summary: 'Approved WP4 usage request',
      policyDecision: 'allow',
      inputClassification: 'internal',
      credentialBoundary: 'short-lived',
      evidenceRequirements: ['artifact-ref', 'execution-receipt'],
      revocationStatus: 'active',
      partnerStatus: 'active',
      capabilityStatus: 'approved',
    },
    resolvedBy: 'user',
    decisionReason: 'Approved for WP4 POC',
    version: 1,
    createdAt: now - 2_500,
    resolvedAt: now - 2_000,
  }).run()

  await db.insert(schema.dispatchTasks).values({
    id: DISPATCH_ID,
    conversationId: CONVERSATION_ID,
    parentRunId: 'run_wp4_parent',
    childRunId: 'run_wp4_child',
    taskId: TASK_ID,
    agentId,
    planItem: {
      id: 'plan_wp4_poc',
      agentId,
      task: 'Run WP4 first slice',
      taskKind: 'analysis',
    },
    currentState: 'completed',
    stateVersion: 1,
    lastEventSequence: 1,
    createdAt: now - 1_000,
    updatedAt: now - 800,
  }).run()

  await db.insert(schema.artifacts).values({
    id: ARTIFACT_ID,
    conversationId: CONVERSATION_ID,
    type: 'document',
    title: 'WP4 cost boundary report',
    content: {
      type: 'document',
      format: 'markdown',
      content: '# WP4 POC artifact',
    },
    version: 1,
    parentArtifactId: null,
    createdByAgentId: agentId,
    createdAt: now - 700,
  }).run()

  await db.insert(schema.artifactProvenance).values({
    id: PROVENANCE_ID,
    artifactId: ARTIFACT_ID,
    projectId: PROJECT_ID,
    conversationId: CONVERSATION_ID,
    sourceKind: 'agent_tool',
    agentId,
    runId: 'run_wp4_child',
    taskId: TASK_ID,
    toolInvocationId: null,
    receipt: {
      summary: 'WP4 artifact provenance attested',
    },
    createdAt: now - 600,
  }).run()

  await db.insert(schema.taskEvents).values({
    id: TASK_EVENT_ID,
    conversationId: CONVERSATION_ID,
    dispatchTaskRowId: DISPATCH_ID,
    runId: 'run_wp4_child',
    taskId: TASK_ID,
    agentId,
    sequence: 1,
    schemaVersion: 1,
    type: 'task.started',
    actorType: 'agent',
    actorId: agentId,
    correlationId: `corr:${TASK_EVENT_ID}`,
    causationId: null,
    idempotencyKey: `idem:${TASK_EVENT_ID}`,
    payload: { summary: 'WP4 execution started' } as Record<string, unknown>,
    createdAt: now - 500,
  }).run()
}

async function seedFederationPartner() {
  const response = await fetch(`${BASE}/api/v8/federation/partners`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: BASE,
      'x-org-id': PARTNER_ORG_ID,
      'x-org-role': 'admin',
    },
    body: JSON.stringify({
      organizationId: PARTNER_ORG_ID,
      role: 'admin',
      name: PARTNER_NAME,
      partnerType: 'external',
      contactRef: `${PARTNER_ORG_ID}@example.com`,
      notes: 'WP4 cost boundary e2e seed.',
    }),
  })

  if (!response.ok) {
    throw new Error(`Partner seed failed (${response.status}): ${await response.text()}`)
  }

  const body = (await response.json()) as { partner: { id: string } }
  const partnerId = body.partner.id

  await postJson(
    `/api/v8/federation/partners/${encodeURIComponent(partnerId)}/evidence`,
    {
      organizationId: PARTNER_ORG_ID,
      role: 'admin',
      evidenceType: 'IDENTITY',
      sourceRef: `partner-evidence://${partnerId}/identity`,
      checksum: `${partnerId}-identity`,
      verificationStatus: 'verified',
    },
    'POST',
    { 'x-org-id': PARTNER_ORG_ID, 'x-org-role': 'admin' },
  )
  await postJson(
    `/api/v8/federation/partners/${encodeURIComponent(partnerId)}/review`,
    {
      organizationId: PARTNER_ORG_ID,
      role: 'admin',
    },
    'POST',
    { 'x-org-id': PARTNER_ORG_ID, 'x-org-role': 'admin' },
  )
  await postJson(
    `/api/v8/federation/partners/${encodeURIComponent(partnerId)}/boundary`,
    {
      organizationId: PARTNER_ORG_ID,
      role: 'admin',
      allowedOrganizations: [PARTNER_ORG_ID],
      allowedProjects: [PROJECT_ID],
      allowedCapabilities: [CAPABILITY_ID],
      allowedTools: ['workspace:read'],
      dataClassification: 'internal',
      rateLimitProfile: 'standard',
      approvalProfile: 'human-confirmation',
    },
    'POST',
    { 'x-org-id': PARTNER_ORG_ID, 'x-org-role': 'admin' },
  )
  await postJson(
    `/api/v8/federation/partners/${encodeURIComponent(partnerId)}/credentials`,
    {
      organizationId: PARTNER_ORG_ID,
      role: 'admin',
      credentialType: 'restricted',
      scopeHash: `${partnerId}-scope`,
      expiresAt: Date.now() + 86_400_000,
    },
    'POST',
    { 'x-org-id': PARTNER_ORG_ID, 'x-org-role': 'admin' },
  )

  return partnerId
}

async function setBudgetLimit(limitMicros: number) {
  const patch = await postJson('/api/billing/budgets', {
    id: 'bud_default',
    projectId: PROJECT_ID,
    limitMicros,
    enabled: true,
  }, 'PATCH')
  if (!patch.ok) {
    throw new Error(`Budget patch failed (${patch.status}): ${await patch.text()}`)
  }
}

async function resolveAgentId() {
  const { db } = await loadDbModule()
  const agents = await db.query.agents.findMany({ limit: 5 })
  const agent = agents.find((item) => item.name === 'E2E Mock') ?? agents[0]
  if (!agent) {
    throw new Error('No agent available for WP4 POC seed')
  }
  return agent.id
}

async function loadDbModule() {
  return import('../src/db/client')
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
