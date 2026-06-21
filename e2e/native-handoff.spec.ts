import { expect, test, type Page } from '@playwright/test'

const CONVERSATION_TITLE = 'E2E Native Handoff'
const ORCHESTRATOR = 'ag_e2e_orchestrator'
const SOURCE = 'ag_e2e_source'
const TARGET = 'ag_e2e_target'

async function createHandoffConversation(page: Page): Promise<string> {
  const response = await page.request.post('/api/conversations', {
    data: {
      title: CONVERSATION_TITLE,
      mode: 'group',
      agentIds: [ORCHESTRATOR, SOURCE, TARGET],
    },
  })
  expect(response.ok()).toBeTruthy()
  const body = (await response.json()) as { conversation: { id: string } }
  return body.conversation.id
}

async function openConversation(page: Page) {
  await page.goto('/')
  await page.locator('aside').getByText(CONVERSATION_TITLE).click()
  await expect(page.getByText(CONVERSATION_TITLE).first()).toBeVisible()
}

async function taskEventTypes(page: Page, conversationId: string): Promise<string[]> {
  const response = await page.request.get(`/api/conversations/${conversationId}/task-events`)
  expect(response.ok()).toBeTruthy()
  const body = (await response.json()) as { taskEvents: Array<{ type: string }> }
  return body.taskEvents.map((event) => event.type)
}

test('native handoff: report_task_status -> editable card -> approve -> downstream task events', async ({
  page,
}) => {
  const conversationId = await createHandoffConversation(page)
  await openConversation(page)

  const input = page.getByTestId('composer-input')
  await input.fill('E2E_HANDOFF_PLAN: run the minimal native handoff validation.')
  await input.press('Enter')

  await expect(page.getByText(/计划待确认/)).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: '执行计划' }).click()

  const handoffCard = page.locator('section').filter({
    hasText: 'Handoff to @E2E Target for downstream completion',
  })
  await expect(handoffCard).toBeVisible({
    timeout: 30_000,
  })
  await expect(page.getByText(/ag_e2e_source\s*->\s*ag_e2e_target/)).toBeVisible()

  await page.getByLabel('Receiving agent').selectOption(TARGET)
  await page
    .getByLabel('Pending work')
    .fill('E2E_TARGET_COMPLETE: target must complete the downstream task after approval')
  await page.getByLabel('Acceptance criteria').fill('E2E handoff target complete')
  await page
    .getByLabel('Instructions')
    .fill('@E2E Target please finish the E2E_TARGET_COMPLETE downstream validation.')
  await page.getByRole('button', { name: 'Approve' }).click()

  await expect(handoffCard).toBeHidden({
    timeout: 15_000,
  })
  await expect(page.getByText(/task completed/i)).toBeVisible({ timeout: 45_000 })
  await expect(page.getByText(/E2E target completed approved handoff/i).first()).toBeVisible()

  await expect
    .poll(() => taskEventTypes(page, conversationId), { timeout: 45_000 })
    .toEqual(
      expect.arrayContaining([
        'task_created',
        'task_assigned',
        'task_started',
        'handoff_requested',
        'handoff_pending_approval',
        'handoff_approved',
        'handoff_dispatched',
        'result_submitted',
        'verification_started',
        'task_completed',
      ]),
    )
})
