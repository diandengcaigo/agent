import { expect, test, type Page } from '@playwright/test'

type RealSmokeProvider = 'openai' | 'openai-compatible' | 'anthropic'

interface RealSmokeConfig {
  provider: RealSmokeProvider
  modelId: string
  apiKey: string
  apiBaseUrl?: string
}

const ORCHESTRATOR = 'ag_orchestrator'
const SOURCE = 'ag_pm'
const TARGET = 'ag_reviewer'

const config = readRealSmokeConfig()

test.describe('native real provider smoke', () => {
  test.skip(!config, realSmokeSkipReason())

  test('provider follows handoff protocol and records durable task events', async ({ page }) => {
    const cfg = config!
    await page.goto('/')
    await configureBuiltinAgentsForProvider(page, cfg)

    const title = `Real Provider Smoke ${cfg.provider} ${Date.now()}`
    const conversationId = await createConversation(page, title)
    await openConversation(page, title)

    await page.getByTestId('composer-input').fill(realProviderSmokePrompt())
    await page.getByTestId('composer-input').press('Enter')

    const pendingPlan = page.getByText(/计划待确认/).locator('..').locator('..')
    await expect(pendingPlan).toBeVisible({ timeout: 90_000 })
    await pendingPlan.getByRole('button', { name: '执行计划' }).click()

    await approvePendingHandoffIfPresent(page)

    await expect.poll(() => taskEventTypes(page, conversationId), { timeout: 180_000 }).toEqual(
      expect.arrayContaining([
        'task_created',
        'task_assigned',
        'task_started',
        'handoff_requested',
        'result_submitted',
        'verification_started',
        'task_completed',
      ]),
    )

    await page.reload()
    await openConversation(page, title)
    await expect(page.getByText(/Task event audit timeline/)).toBeVisible({ timeout: 30_000 })
  })
})

function readRealSmokeConfig(): RealSmokeConfig | null {
  const provider = process.env.AGENTHUB_REAL_SMOKE_PROVIDER as RealSmokeProvider | undefined
  if (!provider) return null
  if (!['openai', 'openai-compatible', 'anthropic'].includes(provider)) return null

  const modelId = process.env.AGENTHUB_REAL_SMOKE_MODEL?.trim()
  const apiKey =
    process.env.AGENTHUB_REAL_SMOKE_API_KEY?.trim() ||
    (provider === 'openai' ? process.env.OPENAI_API_KEY?.trim() : undefined) ||
    (provider === 'anthropic' ? process.env.ANTHROPIC_API_KEY?.trim() : undefined)
  const apiBaseUrl = process.env.AGENTHUB_REAL_SMOKE_BASE_URL?.trim()

  if (!modelId || !apiKey) return null
  if (provider === 'openai-compatible' && !apiBaseUrl) return null
  return {
    provider,
    modelId,
    apiKey,
    ...(apiBaseUrl ? { apiBaseUrl } : {}),
  }
}

function realSmokeSkipReason(): string {
  return [
    'Set AGENTHUB_REAL_SMOKE_PROVIDER=openai|openai-compatible|anthropic,',
    'AGENTHUB_REAL_SMOKE_MODEL, and a key via AGENTHUB_REAL_SMOKE_API_KEY',
    'or the provider-specific env var. OpenAI-compatible also requires AGENTHUB_REAL_SMOKE_BASE_URL.',
  ].join(' ')
}

async function configureBuiltinAgentsForProvider(page: Page, cfg: RealSmokeConfig): Promise<void> {
  const commonPromptSuffix = [
    '',
    'Native multi-agent smoke protocol:',
    '- When assigned a child task, use report_task_status for handoff_requested blockers/handoffs.',
    '- Use report_task_result exactly once when the assigned task is complete.',
    '- Do not merely describe tool calls in prose.',
  ].join('\n')

  await patchAgent(page, ORCHESTRATOR, {
    adapterName: cfg.provider === 'anthropic' ? 'claude-code' : 'custom',
    modelProvider: cfg.provider === 'anthropic' ? undefined : cfg.provider,
    modelId: cfg.modelId,
    apiKey: cfg.apiKey,
    apiBaseUrl: cfg.apiBaseUrl ?? null,
    systemPrompt: [
      'You are the AgentHub Orchestrator for a real-provider smoke test.',
      'Create exactly two tasks: t1 assigned to ag_pm and t2 assigned to ag_reviewer.',
      't2 must depend on t1. t1 must explicitly request a handoff to @Reviewer through report_task_status.',
      'Keep both tasks analysis-only; do not require project outputs or build commands.',
      commonPromptSuffix,
    ].join('\n'),
    toolNames: ['plan_tasks', 'ask_user', 'fs_list', 'fs_read', 'read_artifact', 'read_attachment'],
  })
  await patchAgent(page, SOURCE, {
    adapterName: cfg.provider === 'anthropic' ? 'claude-code' : 'custom',
    modelProvider: cfg.provider === 'anthropic' ? undefined : cfg.provider,
    modelId: cfg.modelId,
    apiKey: cfg.apiKey,
    apiBaseUrl: cfg.apiBaseUrl ?? null,
    systemPrompt: [
      'You are the Source agent in a real-provider smoke test.',
      'When assigned the first task, summarize what you inspected, then call report_task_status with type handoff_requested.',
      'The handoff target must be @Reviewer or suggestedToAgentId ag_reviewer.',
      'Do not call report_task_result for the source task after requesting handoff.',
      commonPromptSuffix,
    ].join('\n'),
    toolNames: ['fs_list', 'fs_read', 'read_artifact', 'read_attachment', 'ask_user'],
  })
  await patchAgent(page, TARGET, {
    adapterName: cfg.provider === 'anthropic' ? 'claude-code' : 'custom',
    modelProvider: cfg.provider === 'anthropic' ? undefined : cfg.provider,
    modelId: cfg.modelId,
    apiKey: cfg.apiKey,
    apiBaseUrl: cfg.apiBaseUrl ?? null,
    systemPrompt: [
      'You are the Reviewer target agent in a real-provider smoke test.',
      'When assigned downstream review work, inspect the provided task context and complete it with report_task_result.',
      'Keep the final result concise and mark all acceptance criteria as passed when satisfied.',
      commonPromptSuffix,
    ].join('\n'),
    toolNames: ['fs_list', 'fs_read', 'read_artifact', 'read_attachment', 'bash'],
  })
}

async function patchAgent(
  page: Page,
  agentId: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const response = await page.request.patch(`/api/agents/${agentId}`, {
    headers: { referer: 'http://localhost/' },
    data: patch,
  })
  expect(response.ok(), await response.text()).toBeTruthy()
}

async function createConversation(page: Page, title: string): Promise<string> {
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

async function openConversation(page: Page, title: string): Promise<void> {
  await page.goto('/')
  await page.locator('aside').getByText(title).click()
  await expect(page.getByText(title).first()).toBeVisible()
}

async function approvePendingHandoffIfPresent(page: Page): Promise<void> {
  const approveButton = page.getByRole('button', { name: 'Approve', exact: true }).first()
  try {
    await approveButton.waitFor({ state: 'visible', timeout: 60_000 })
    await approveButton.click()
  } catch {
    // Low-risk handoffs may auto-dispatch without an approval card.
  }
}

async function taskEventTypes(page: Page, conversationId: string): Promise<string[]> {
  const response = await page.request.get(`/api/conversations/${conversationId}/task-events`)
  expect(response.ok()).toBeTruthy()
  const body = (await response.json()) as { taskEvents: Array<{ type: string }> }
  return body.taskEvents.map((event) => event.type)
}

function realProviderSmokePrompt(): string {
  return [
    'Run a minimal native multi-agent real-provider smoke test.',
    'Use the Orchestrator plan to assign Source first and Reviewer second.',
    'Source must inspect the current workspace at a read-only level and hand off the final validation to @Reviewer using report_task_status.',
    'Reviewer must complete the downstream validation with report_task_result.',
    'All workflow state must be reported through AgentHub tools, not only prose.',
  ].join('\n')
}
