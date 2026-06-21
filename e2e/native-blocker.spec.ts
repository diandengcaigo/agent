import { expect, test, type Page } from '@playwright/test'

const ORCHESTRATOR = 'ag_e2e_orchestrator'
const SOURCE = 'ag_e2e_source'

async function createBlockerConversation(page: Page, title: string): Promise<string> {
  const response = await page.request.post('/api/conversations', {
    data: {
      title,
      mode: 'group',
      agentIds: [ORCHESTRATOR, SOURCE],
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

async function startBlockerScenario(page: Page, title: string, prompt: string): Promise<string> {
  const conversationId = await createBlockerConversation(page, title)
  await openConversation(page, title)

  const input = page.getByTestId('composer-input')
  await input.fill(prompt)
  await input.press('Enter')

  await expect(page.getByText(/计划待确认/)).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: '执行计划' }).click()
  return conversationId
}

test('native blocker: user_input report records task_blocked without failing task', async ({ page }) => {
  const conversationId = await startBlockerScenario(
    page,
    'E2E Native User Input Blocker',
    'E2E_USER_INPUT_BLOCKER_PLAN: run the user-input blocker validation.',
  )

  await expect(page.getByText(/task blocked/i)).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/Need product owner to choose the rollout region/)).toBeVisible()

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

  await expect(page.getByText(/task blocked/i)).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/Cannot continue because the required fixture is corrupted/)).toBeVisible()
  await expect(page.getByText(/task failed/i)).toBeVisible({ timeout: 30_000 })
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
