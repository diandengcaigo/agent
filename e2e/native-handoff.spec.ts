import { expect, test, type Page } from '@playwright/test'

const ORCHESTRATOR = 'ag_e2e_orchestrator'
const SOURCE = 'ag_e2e_source'
const TARGET = 'ag_e2e_target'

async function createHandoffConversation(page: Page, title: string): Promise<string> {
  const response = await page.request.post('/api/conversations', {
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

async function startPendingHandoff(page: Page, title: string) {
  const conversationId = await createHandoffConversation(page, title)
  await openConversation(page, title)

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

  return { conversationId, handoffCard }
}

test('native handoff: report_task_status -> editable card -> approve -> downstream task events', async ({
  page,
}) => {
  const { conversationId, handoffCard } = await startPendingHandoff(page, 'E2E Native Handoff Approve')

  await page.getByLabel('Receiving agent').selectOption(TARGET)
  await page
    .getByLabel('Pending work')
    .fill('E2E_TARGET_COMPLETE: target must complete the downstream task after approval')
  await page.getByLabel('Acceptance criteria').fill('E2E handoff target complete')
  await page
    .getByLabel('Instructions')
    .fill('@E2E Target please finish the E2E_TARGET_COMPLETE downstream validation.')
  await handoffCard.getByRole('button', { name: 'Approve', exact: true }).click()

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

test('native handoff: pending handoff reject removes card and records source event', async ({ page }) => {
  const { conversationId, handoffCard } = await startPendingHandoff(page, 'E2E Native Handoff Reject')

  await handoffCard.getByRole('button', { name: 'Reject', exact: true }).click()

  await expect(handoffCard).toBeHidden({
    timeout: 15_000,
  })
  await expect(page.getByText(/handoff rejected/i)).toBeVisible({ timeout: 15_000 })

  await expect
    .poll(() => taskEventTypes(page, conversationId), { timeout: 15_000 })
    .toEqual(
      expect.arrayContaining([
        'task_created',
        'task_assigned',
        'task_started',
        'handoff_requested',
        'handoff_pending_approval',
        'handoff_rejected',
      ]),
    )
  await expect.poll(() => taskEventTypes(page, conversationId), { timeout: 5_000 }).not.toContain(
    'handoff_dispatched',
  )
})
