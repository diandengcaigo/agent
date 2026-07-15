import { expect, test, type Page } from '@playwright/test'
import { resetV8FeatureFlags } from '../src/config/v8-features'
import { resetV9FeatureFlags } from '../src/config/v9-features'

test.describe('V9 federated execution POC', () => {
  test.beforeEach(async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'federatedExecutionEnabled=true'
    process.env.AGENTHUB_V9_GATE_OVERRIDES = 'true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()
  })

  test.afterEach(async () => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_V9_FEATURES
    delete process.env.AGENTHUB_V9_GATE_OVERRIDES
    resetV8FeatureFlags()
    resetV9FeatureFlags()
  })

test('covers the gate matrix and main execution path', async ({ page }) => {
    await expectLocked(page, '/v9/executions?v8Federation=false&v9FederatedExecution=false')
    await expectLocked(page, '/v9/executions?v8Federation=true&v9FederatedExecution=false')
    await expectLocked(page, '/v9/executions?v8Federation=false&v9FederatedExecution=true')

    const seed = await seedFederatedExecutionFixture()
    await createProjectRecoveryCheckpoint(seed.organizationId, seed.projectId)

    await expect
      .poll(async () => {
        const response = await page.request.get(
          `/api/v9/executions?orgId=${seed.organizationId}&role=admin&v8Federation=true&v9FederatedExecution=true&executionId=${encodeURIComponent(seed.executionId)}`,
          {
            headers: {
              'x-org-id': seed.organizationId,
              'x-org-role': 'admin',
            },
          },
        )
        expect(response.ok(), await response.text()).toBeTruthy()
        const body = (await response.json()) as {
          summary: { executions: number; artifacts: number; evidence: number }
        }
        return body.summary
      })
      .toMatchObject({ executions: 1, artifacts: 1 })

    await expect
      .poll(async () => {
        const response = await page.request.get(
          `/api/v9/executions?orgId=${seed.organizationId}&role=admin&v8Federation=true&v9FederatedExecution=true&executionId=${encodeURIComponent(seed.executionId)}`,
          {
            headers: {
              'x-org-id': seed.organizationId,
              'x-org-role': 'admin',
            },
          },
        )
        expect(response.ok(), await response.text()).toBeTruthy()
        const body = (await response.json()) as {
          summary: { executions: number; artifacts: number; evidence: number }
        }
        return body.summary.evidence
      })
      .toBeGreaterThanOrEqual(1)

    await page.goto(`/v9/executions?v8Federation=true&v9FederatedExecution=true&orgId=${seed.organizationId}&role=admin&executionId=${encodeURIComponent(seed.executionId)}`)

    await expect(page.getByRole('heading', { name: /Federated Execution and Evidence Exchange/i })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Executions' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Approvals' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Artifacts' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Evidence' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Lineage' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Recovery' })).toBeVisible()
    await expect(page.getByText('Run analysis', { exact: false }).first()).toBeVisible()
    await expect(page.getByText('Artifacts: 1', { exact: false }).first()).toBeVisible()

    await page.getByRole('tab', { name: 'Approvals' }).click()
    await expect(page.getByText('Approved execution request', { exact: false }).first()).toBeVisible()

    await page.getByRole('tab', { name: 'Artifacts' }).click()
    await expect(page.getByText('Artifacts: 1', { exact: false }).first()).toBeVisible()
    await expect(page.getByText('Return status: accepted', { exact: false }).first()).toBeVisible()
    await expect(page.getByText('Accepted:', { exact: false }).first()).toBeVisible()

    await page.getByRole('tab', { name: 'Evidence' }).click()
    await expect(page.getByText('artifact_provenance', { exact: false }).first()).toBeVisible()
    await expect(page.getByText('Signature status: attested', { exact: false }).first()).toBeVisible()

    await page.getByRole('tab', { name: 'Lineage' }).click()
    await expect(page.getByText('Partner sources', { exact: false })).toBeVisible()

    await page.getByRole('tab', { name: 'Recovery' }).click()
    await expect(page.getByText('Recovery checkpoints', { exact: false })).toBeVisible()
    await expect(page.getByText('Checkpoint count: 1', { exact: false }).first()).toBeVisible()
    await expect(page.getByText('Recovery decisions', { exact: false })).toBeVisible()

    const executionApi = await page.request.get(
      `/api/v9/executions/${encodeURIComponent(seed.executionId)}?orgId=${seed.organizationId}&role=admin&v8Federation=true&v9FederatedExecution=true`,
      {
        headers: {
          'x-org-id': seed.organizationId,
          'x-org-role': 'admin',
        },
      },
    )
    expect(executionApi.ok(), await executionApi.text()).toBeTruthy()

    const recoveryApi = await page.request.get(
      `/api/v9/executions/${encodeURIComponent(seed.executionId)}/recovery?orgId=${seed.organizationId}&role=admin&v8Federation=true&v9FederatedExecution=true`,
      {
        headers: {
          'x-org-id': seed.organizationId,
          'x-org-role': 'admin',
        },
      },
    )
    expect(recoveryApi.ok(), await recoveryApi.text()).toBeTruthy()
    const recoveryBody = (await recoveryApi.json()) as { recovery: { checkpointCount: number; decisionCount: number } }
    expect(recoveryBody.recovery.checkpointCount).toBe(1)
    expect(recoveryBody.recovery.decisionCount).toBeGreaterThanOrEqual(1)
  })
})

async function expectLocked(page: Page, path: string) {
  const response = await page.goto(path)
  expect(response?.ok() ?? false).toBe(true)
  await expect(page.getByRole('heading', { name: 'Execution route is locked', exact: true })).toBeVisible()
}

async function seedFederatedExecutionFixture() {
  const organizationId = `org-wp3-${Date.now()}`
  const { agentId } = await getMockAgent()
  const conversation = await createConversation(organizationId, agentId)
  const project = await createProject(organizationId, conversation.id)
  const task = await createProjectTask(organizationId, project.id, agentId)
  const approval = await createProjectApproval(organizationId, project.id, task.id)
  await approveProjectApproval(organizationId, approval.id)
  const invocation = await createApprovedInvocation(organizationId, project.id, task.id, approval.id)

  return {
    organizationId,
    projectId: project.id,
    taskId: task.id,
    approvalId: approval.id,
    executionId: invocation.executionId,
  }
}

async function getMockAgent() {
  const response = await fetchJson('/api/agents', {
    method: 'GET',
    headers: { 'x-org-id': 'local-user', 'x-org-role': 'admin' },
  })
  if (!response.ok) {
    throw new Error(`Agent list failed (${response.status}): ${await response.text()}`)
  }
  const body = (await response.json()) as { agents: Array<{ id: string; name: string }> }
  const agent = body.agents.find((item) => item.name === 'E2E Mock') ?? body.agents[0]
  if (!agent) throw new Error('No agent available for WP3 invocation test')
  return { agentId: agent.id, name: agent.name }
}

async function createConversation(organizationId: string, agentId: string) {
  const response = await fetchJson('/api/conversations', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-org-id': organizationId, 'x-org-role': 'owner' },
    body: {
      title: 'WP3 Federated Execution Conversation',
      mode: 'single',
      agentIds: [agentId],
    },
  })
  if (!response.ok) {
    throw new Error(`Conversation seed failed (${response.status}): ${await response.text()}`)
  }
  const body = (await response.json()) as { conversation: { id: string } }
  return body.conversation
}

async function createProject(organizationId: string, primaryConversationId: string) {
  const response = await fetchJson('/api/projects', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-org-id': organizationId, 'x-org-role': 'owner' },
    body: {
      name: 'Federated Project',
      goal: 'Exercise WP3 first slice',
      primaryConversationId,
      autonomyLevel: 1,
    },
  })
  if (!response.ok) {
    throw new Error(`Project seed failed (${response.status}): ${await response.text()}`)
  }
  const body = (await response.json()) as { project: { id: string } }
  return body.project
}

async function createProjectTask(organizationId: string, projectId: string, assigneeAgentId: string) {
  const response = await fetchJson(`/api/projects/${encodeURIComponent(projectId)}/tasks`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-org-id': organizationId, 'x-org-role': 'owner' },
    body: {
      title: 'Run analysis',
      description: 'Analyze',
      kind: 'implementation',
      assigneeAgentId,
    },
  })
  if (!response.ok) {
    throw new Error(`Task seed failed (${response.status}): ${await response.text()}`)
  }
  const body = (await response.json()) as { task: { id: string } }
  return body.task
}

async function createProjectApproval(organizationId: string, projectId: string, taskId: string) {
  const response = await fetchJson(`/api/projects/${encodeURIComponent(projectId)}/approvals`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-org-id': organizationId, 'x-org-role': 'owner' },
    body: {
      taskId,
      riskLevel: 'medium',
      request: {
        callerOrganizationId: organizationId,
        providerOrganizationId: 'org-provider',
        providerPartnerLabel: 'Partner One',
        approvedCapabilityId: 'cap-wp3-mock',
        approvedCapabilityVersion: '1.0.0',
        policyDecision: 'allow',
        inputClassification: 'internal',
        credentialBoundary: 'short-lived',
        evidenceRequirements: ['artifact-ref', 'execution-receipt'],
        summary: 'Approved execution request',
        revocationStatus: 'active',
        partnerStatus: 'active',
        capabilityStatus: 'approved',
        agentScriptHint: 'e2e_mock_artifact_complete',
      },
    },
  })
  if (!response.ok) {
    throw new Error(`Approval seed failed (${response.status}): ${await response.text()}`)
  }
  const body = (await response.json()) as { approval: { id: string } }
  return body.approval
}

async function approveProjectApproval(organizationId: string, approvalId: string) {
  const response = await fetchJson(`/api/project-approvals/${encodeURIComponent(approvalId)}/resolve`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-org-id': organizationId, 'x-org-role': 'owner' },
    body: {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'user',
    },
  })
  if (!response.ok) {
    throw new Error(`Approval resolve failed (${response.status}): ${await response.text()}`)
  }
  return response
}

async function createApprovedInvocation(organizationId: string, projectId: string, taskId: string, approvalId: string) {
  const response = await fetchJson('/api/v9/executions?v8Federation=true&v9FederatedExecution=true', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-org-id': organizationId, 'x-org-role': 'admin' },
    body: {
      projectId,
      taskId,
      approvalId,
      callerOrganizationId: organizationId,
      providerOrganizationId: 'org-provider',
      approvedCapabilityId: 'cap-wp3-mock',
      approvedCapabilityVersion: '1.0.0',
      policyDecision: 'allow',
      inputClassification: 'internal',
      credentialBoundary: 'short-lived',
      evidenceRequirements: ['artifact-ref', 'execution-receipt'],
      requestSummary: 'Approved execution request',
      resolvedBy: 'user',
      actorId: 'user',
      agentScriptHint: 'e2e_mock_artifact_complete',
    },
  })
  if (!response.ok) {
    throw new Error(`Invocation failed (${response.status}): ${await response.text()}`)
  }
  const body = (await response.json()) as { execution: { executionId: string } }
  return body.execution
}

async function createProjectRecoveryCheckpoint(organizationId: string, projectId: string) {
  const response = await fetchJson(`/api/projects/${encodeURIComponent(projectId)}/recovery`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-org-id': organizationId, 'x-org-role': 'owner' },
    body: {
      action: 'checkpoint',
      label: 'WP3 Beta checkpoint',
      summary: 'Checkpoint for federated execution recovery coverage',
      createdBy: 'user',
    },
  })
  if (!response.ok) {
    throw new Error(`Recovery checkpoint failed (${response.status}): ${await response.text()}`)
  }
  return response
}

async function fetchJson(
  url: string,
  init: { method: string; headers: Record<string, string>; body?: Record<string, unknown> },
) {
  const headers = {
    ...init.headers,
    origin: 'http://localhost',
    referer: 'http://localhost/',
  }
  return fetch(new URL(url, 'http://127.0.0.1:3000'), {
    method: init.method,
    headers,
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  })
}
