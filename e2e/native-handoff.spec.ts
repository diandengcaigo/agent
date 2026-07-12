import { expect, test, type Page } from '@playwright/test'

const ORCHESTRATOR = 'ag_e2e_orchestrator'
const SOURCE = 'ag_e2e_source'
const TARGET = 'ag_e2e_target'

async function createHandoffConversation(page: Page, title: string): Promise<string> {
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

async function startHandoff(page: Page, title: string, prompt: string) {
  const conversationId = await createHandoffConversation(page, title)
  await openConversation(page, title)

  const input = page.getByTestId('composer-input')
  await input.fill(prompt)
  await input.press('Enter')

  await expect(page.getByText(/计划待确认/)).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: '执行计划' }).click()
  return conversationId
}

async function startPendingHandoff(page: Page, title: string) {
  const conversationId = await startHandoff(
    page,
    title,
    'E2E_HANDOFF_PLAN: run the minimal native handoff validation.',
  )

  const handoffCard = page
    .locator('section')
    .filter({ hasText: 'Handoff to @E2E Target for downstream completion' })
    .filter({ hasText: 'Pending work' })
  await expect(handoffCard).toBeVisible({
    timeout: 30_000,
  })
  await expect(handoffCard.getByText(/From:\s*E2E Source/)).toBeVisible()
  await expect(handoffCard.getByText(/To:\s*E2E Target/)).toBeVisible()
  await expect(handoffCard.getByText(/Risk:\s*high/i)).toBeVisible()
  await expect(handoffCard.getByText(/Reason:\s*Target paths were not declared for the handoff/)).toBeVisible()
  await expect(page.getByText('Handoff requested', { exact: true })).toBeVisible()
  await expect(page.getByText(/Target: @E2E Target/)).toBeVisible()
  await expect(page.getByText('Handoff approval needed', { exact: true })).toBeVisible()

  return { conversationId, handoffCard }
}

test('native handoff: report_task_status -> editable card -> approve -> downstream task events', async ({
  page,
}) => {
  const { conversationId, handoffCard } = await startPendingHandoff(page, 'E2E Native Handoff Approve')

  await page.getByLabel('Receiving agent').selectOption(TARGET)
  await expect(page.getByLabel('Receiving agent')).toHaveValue(TARGET)
  await expect(handoffCard.getByText(/To:\s*E2E Target/)).toBeVisible()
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
  await expect(page.getByText('Completed', { exact: true })).toBeVisible({ timeout: 45_000 })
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
  await expect(page.getByText('Handoff rejected', { exact: true })).toBeVisible({ timeout: 15_000 })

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

test('native handoff: low-risk handoff auto dispatches without pending approval card', async ({ page }) => {
  const conversationId = await startHandoff(
    page,
    'E2E Native Handoff Auto Dispatch',
    'E2E_AUTO_HANDOFF_PLAN: run the low-risk native handoff validation.',
  )

  await expect(page.getByText(/Low-risk handoff to @E2E Target/)).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/Pending work/)).toHaveCount(0)
  await expect(page.getByText('Completed', { exact: true })).toBeVisible({ timeout: 45_000 })
  await expect(page.getByText(/E2E target completed approved handoff/i).first()).toBeVisible()

  await expect
    .poll(() => taskEventTypes(page, conversationId), { timeout: 45_000 })
    .toEqual(
      expect.arrayContaining([
        'task_created',
        'task_assigned',
        'task_started',
        'handoff_requested',
        'handoff_approved',
        'handoff_dispatched',
        'result_submitted',
        'verification_started',
        'task_completed',
      ]),
    )
  await expect.poll(() => taskEventTypes(page, conversationId), { timeout: 5_000 }).not.toContain(
    'handoff_pending_approval',
  )
})
