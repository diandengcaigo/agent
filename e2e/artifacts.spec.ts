import { expect, test, type Page } from '@playwright/test'

const MOCK_AGENT = 'E2E Mock'
const ARTIFACT_MAKER = 'ag_e2e_artifact_maker'
const ORCHESTRATOR = 'ag_e2e_orchestrator'

// ─── 辅助函数 ────────────────────────────────────────────────

async function createSingleChat(page: Page, agentName: string = MOCK_AGENT) {
  await page.goto('/')
  await page.getByRole('button', { name: '新建对话' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button').filter({ hasText: agentName }).first().click()
  await expect(dialog.getByText(/将创建单聊/)).toBeVisible()
  await dialog.getByRole('button', { name: '创建' }).click()
  await expect(dialog).toBeHidden()
}

async function createGroupConversation(page: Page, title: string, agentIds: string[]): Promise<string> {
  const response = await page.request.post('/api/conversations', {
    data: {
      title,
      mode: 'group',
      agentIds,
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

const lastCompleteAgentMsg = (page: Page) =>
  page.locator('[data-role="agent"][data-status="complete"]').last()

// ─── 测试 ────────────────────────────────────────────────────

test('artifact: agent creates document artifact and artifact card appears in chat', async ({
  page,
}) => {
  // 使用 E2E Artifact Maker 创建单聊
  await createSingleChat(page, 'E2E Artifact Maker')

  const input = page.getByTestId('composer-input')
  await input.fill('E2E_ARTIFACT_MAKE: create a test document artifact')
  await input.press('Enter')

  // 等待 agent 回复完成
  const msg = lastCompleteAgentMsg(page)
  await expect(msg).toBeVisible({ timeout: 30_000 })

  // 验证产物卡片出现在聊天面板中
  const artifactRef = msg.locator('[data-part-type="artifact_ref"]')
  await expect(artifactRef.first()).toBeVisible({ timeout: 15_000 })

  // 验证产物名称可见
  await expect(msg.getByText('E2E 测试文档')).toBeVisible({ timeout: 10_000 })
})

test('group dispatch: orchestrator dispatches to two agents producing artifacts', async ({
  page,
}) => {
  const title = 'E2E Group Dispatch Artifact'
  const conversationId = await createGroupConversation(page, title, [
    ORCHESTRATOR,
    'ag_e2e_mock',
    ARTIFACT_MAKER,
  ])
  await openConversation(page, title)

  const input = page.getByTestId('composer-input')
  await input.fill('E2E_GROUP_DISPATCH_PLAN: dispatch to two agents for artifact production')
  await input.press('Enter')

  // 等待计划卡片出现
  const pendingPlan = page.getByText(/计划待确认/).locator('..').locator('..')
  await expect(pendingPlan).toBeVisible({ timeout: 30_000 })

  // 执行计划
  await pendingPlan.getByRole('button', { name: '执行计划' }).click()

  // 等待任务完成 —— 两个 agent 的消息都 complete
  await expect(async () => {
    const agentMsgs = page.locator('[data-role="agent"][data-status="complete"]')
    const count = await agentMsgs.count()
    expect(count).toBeGreaterThanOrEqual(2)
  }).toPass({ timeout: 60_000 })

  // 验证两个 agents 都产生了产物卡片
  const allAgentMsgs = page.locator('[data-role="agent"][data-status="complete"]')
  const msgCount = await allAgentMsgs.count()

  let foundMockArtifact = false
  let foundArtifactMakerArtifact = false

  for (let i = 0; i < msgCount; i++) {
    const msg = allAgentMsgs.nth(i)
    const text = await msg.textContent()
    if (text?.includes('E2E Mock 分析报告')) foundMockArtifact = true
    if (text?.includes('E2E 演示网页')) foundArtifactMakerArtifact = true
  }

  expect(foundMockArtifact, 'E2E Mock should produce artifact card').toBe(true)
  expect(
    foundArtifactMakerArtifact,
    'E2E Artifact Maker should produce artifact card',
  ).toBe(true)
})
