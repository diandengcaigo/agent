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

    const snapshotResponse = await page.request.get(
      `/api/v9/executions?orgId=${seed.organizationId}&role=admin&v8Federation=true&v9FederatedExecution=true`,
      {
        headers: {
          'x-org-id': seed.organizationId,
          'x-org-role': 'admin',
        },
      },
    )
    expect(snapshotResponse.ok(), await snapshotResponse.text()).toBeTruthy()
    const snapshotBody = (await snapshotResponse.json()) as { summary: { executions: number } }
    expect(snapshotBody.summary.executions).toBeGreaterThan(0)

    await page.goto(`/v9/executions?v8Federation=true&v9FederatedExecution=true&orgId=${seed.organizationId}&role=admin&executionId=${encodeURIComponent(seed.executionId)}`)

    await expect(page.getByRole('heading', { name: /Federated Execution and Evidence Exchange/i })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Executions' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Approvals' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Artifacts' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Evidence' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Lineage' })).toBeVisible()
    await expect(page.getByText('Run analysis', { exact: false }).first()).toBeVisible()

    await page.getByRole('tab', { name: 'Approvals' }).click()
    await expect(page.getByText('Approved execution request', { exact: false }).first()).toBeVisible()

    await page.getByRole('tab', { name: 'Artifacts' }).click()
    await expect(page.getByText('No artifacts matched', { exact: false })).toBeVisible()

    await page.getByRole('tab', { name: 'Evidence' }).click()
    await expect(page.getByText('No evidence matched', { exact: false })).toBeVisible()

    await page.getByRole('tab', { name: 'Lineage' }).click()
    await expect(page.getByText('Partner sources', { exact: false })).toBeVisible()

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
  })
})

async function expectLocked(page: Page, path: string) {
  const response = await page.goto(path)
  expect(response?.ok() ?? false).toBe(true)
  await expect(page.getByRole('heading', { name: 'Execution route is locked', exact: true })).toBeVisible()
}

async function seedFederatedExecutionFixture() {
  const organizationId = `org-wp3-${Date.now()}`
  const projectId = `project-${Date.now()}`
  const taskId = `task-${Date.now()}`
  const approvalId = `approval-${Date.now()}`
  const project = await createProject(organizationId)
  const task = await createProjectTask(organizationId, project.id)
  const approval = await createProjectApproval(organizationId, project.id, task.id)

  return {
    organizationId,
    projectId: project.id,
    taskId: task.id,
    approvalId: approval.id,
    executionId: `task:${task.id}`,
  }
}

async function createProject(organizationId: string) {
  const response = await fetchJson('/api/projects', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-org-id': organizationId, 'x-org-role': 'owner' },
    body: {
      name: 'Federated Project',
      goal: 'Exercise WP3 first slice',
      autonomyLevel: 1,
    },
  })
  if (!response.ok) {
    throw new Error(`Project seed failed (${response.status}): ${await response.text()}`)
  }
  const body = (await response.json()) as { project: { id: string } }
  return body.project
}

async function createProjectTask(organizationId: string, projectId: string) {
  const response = await fetchJson(`/api/projects/${encodeURIComponent(projectId)}/tasks`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-org-id': organizationId, 'x-org-role': 'owner' },
    body: {
      title: 'Run analysis',
      description: 'Analyze',
      kind: 'implementation',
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
        providerOrganizationId: 'org-provider',
        providerPartnerLabel: 'Partner One',
        summary: 'Approved execution request',
        revocationStatus: 'active',
      },
    },
  })
  if (!response.ok) {
    throw new Error(`Approval seed failed (${response.status}): ${await response.text()}`)
  }
  const body = (await response.json()) as { approval: { id: string } }
  return body.approval
}

async function fetchJson(
  url: string,
  init: { method: string; headers: Record<string, string>; body: Record<string, unknown> },
) {
  const headers = {
    ...init.headers,
    origin: 'http://localhost',
    referer: 'http://localhost/',
  }
  return fetch(new URL(url, 'http://127.0.0.1:3000'), {
    method: init.method,
    headers,
    body: JSON.stringify(init.body),
  })
}
