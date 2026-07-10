import { expect, test, type Page } from '@playwright/test'

const ORCHESTRATOR = 'ag_e2e_orchestrator'
const SOURCE = 'ag_e2e_source'
const TARGET = 'ag_e2e_target'

async function createBlockerConversation(page: Page, title: string): Promise<string> {
  await page.goto('/')
  const response = await page.request.post('/api/conversations', {
    headers: { referer: 'http://localhost/' },
    data: {
      title,
      mode: 'group',
      agentIds: [ORCHESTRATOR, SOURCE, TARGET],
    },
  })
  expect(response.ok()).toBeTruthy()
  const body = (await response.json()) as { conversation: { id: string } }
  return body.conversation.id
}

async function openConversation(page: Page, title: string) {
  await page.goto('/')
  await page.locator('aside').getByText(title).click()
  await expect(page.getByText(title).first()).toBeVisible()
}

async function taskEventTypes(page: Page, conversationId: string): Promise<string[]> {
  const response = await page.request.get(`/api/conversations/${conversationId}/task-events`)
  expect(response.ok()).toBeTruthy()
  const body = (await response.json()) as { taskEvents: Array<{ type: string }> }
  return body.taskEvents.map((event) => event.type)
}

async function taskEvents(page: Page, conversationId: string): Promise<Array<{ type: string; taskId: string }>> {
  const response = await page.request.get(`/api/conversations/${conversationId}/task-events`)
  expect(response.ok()).toBeTruthy()
  const body = (await response.json()) as { taskEvents: Array<{ type: string; taskId: string }> }
  return body.taskEvents.map((event) => ({ type: event.type, taskId: event.taskId }))
}

async function startBlockerScenario(page: Page, title: string, prompt: string): Promise<string> {
  const conversationId = await createBlockerConversation(page, title)
  await openConversation(page, title)

  const input = page.getByTestId('composer-input')
  await input.fill(prompt)
  await input.press('Enter')

  const pendingPlan = page.getByText(/计划待确认/).locator('..').locator('..')
  await expect(pendingPlan).toBeVisible({ timeout: 30_000 })
  await pendingPlan.getByRole('button', { name: '执行计划' }).click()
  return conversationId
}

test('native blocker: user_input report records task_blocked without failing task', async ({ page }) => {
  const conversationId = await startBlockerScenario(
    page,
    'E2E Native User Input Blocker',
    'E2E_USER_INPUT_BLOCKER_PLAN: run the user-input blocker validation.',
  )

  await expect(page.getByText('Blocked', { exact: true })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/Need product owner to choose the rollout region/)).toBeVisible()
  await expect(page.getByText(/Blocker: user_input/)).toBeVisible()

  await expect
    .poll(() => taskEventTypes(page, conversationId), { timeout: 30_000 })
    .toEqual(
      expect.arrayContaining([
        'task_created',
        'task_assigned',
        'task_started',
        'task_blocked',
      ]),
    )
  await expect.poll(() => taskEventTypes(page, conversationId), { timeout: 5_000 }).not.toContain(
    'task_failed',
  )
})

test('native blocker: unrecoverable report records task_blocked then task_failed', async ({ page }) => {
  const conversationId = await startBlockerScenario(
    page,
    'E2E Native Unrecoverable Blocker',
    'E2E_UNRECOVERABLE_BLOCKER_PLAN: run the unrecoverable blocker validation.',
  )

  await expect(page.getByText('Blocked', { exact: true })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/Cannot continue because the required fixture is corrupted/)).toBeVisible()
  await expect(page.getByText(/Blocker: unrecoverable/)).toBeVisible()
  await expect(page.getByText('Failed', { exact: true })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/Task reported unrecoverable blocker/)).toBeVisible()

  await expect
    .poll(() => taskEventTypes(page, conversationId), { timeout: 30_000 })
    .toEqual(
      expect.arrayContaining([
        'task_created',
        'task_assigned',
        'task_started',
        'task_blocked',
        'task_failed',
      ]),
    )
})

test('native blocker: missing_capability triggers a replanned remediation task', async ({ page }) => {
  const conversationId = await startBlockerScenario(
    page,
    'E2E Native Missing Capability Replan',
    'E2E_MISSING_CAPABILITY_REPLAN_PLAN: run the missing-capability replan validation.',
  )

  await expect(page.getByText('Blocked', { exact: true })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/Need an agent with handoff_target capability/)).toBeVisible()
  await expect(page.getByText(/Blocker: missing_capability/)).toBeVisible()

  const pendingPlan = page.getByText(/计划待确认/).locator('..').locator('..')
  await expect(pendingPlan).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/E2E_REPLAN_COMPLETE/)).toBeVisible()
  await pendingPlan.getByRole('button', { name: '执行计划' }).click()

  await expect(page.getByText('Completed', { exact: true })).toBeVisible({ timeout: 45_000 })
  await expect(page.getByText(/E2E missing capability replan completed/i).first()).toBeVisible()

  await expect
    .poll(() => taskEvents(page, conversationId), { timeout: 45_000 })
    .toEqual(
      expect.arrayContaining([
        { type: 'task_blocked', taskId: 't1' },
        { type: 'task_created', taskId: 't1_replan' },
        { type: 'task_assigned', taskId: 't1_replan' },
        { type: 'task_started', taskId: 't1_replan' },
        { type: 'task_completed', taskId: 't1_replan' },
      ]),
    )
})

test('native blocker: missing_tool triggers a redispatched remediation task', async ({ page }) => {
  const conversationId = await startBlockerScenario(
    page,
    'E2E Native Missing Tool Redispatch',
    'E2E_MISSING_TOOL_REDISPATCH_PLAN: run the missing-tool redispatch validation.',
  )

  await expect(page.getByText('Blocked', { exact: true })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/Need fs_read tool to inspect the required file/)).toBeVisible()
  await expect(page.getByText(/Blocker: missing_tool/)).toBeVisible()

  const pendingPlan = page.getByText(/计划待确认/).locator('..').locator('..')
  await expect(pendingPlan).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/E2E_REDISPATCH_COMPLETE/)).toBeVisible()
  await pendingPlan.getByRole('button', { name: '执行计划' }).click()

  await expect(page.getByText('Completed', { exact: true })).toBeVisible({ timeout: 45_000 })
  await expect(page.getByText(/E2E missing tool redispatch completed/i).first()).toBeVisible()

  await expect
    .poll(() => taskEvents(page, conversationId), { timeout: 45_000 })
    .toEqual(
      expect.arrayContaining([
        { type: 'task_blocked', taskId: 't1' },
        { type: 'task_created', taskId: 't1_redispatch' },
        { type: 'task_assigned', taskId: 't1_redispatch' },
        { type: 'task_started', taskId: 't1_redispatch' },
        { type: 'task_completed', taskId: 't1_redispatch' },
      ]),
    )
})
