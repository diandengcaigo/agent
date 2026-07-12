import { expect, test } from '@playwright/test'

test('management page exposes AgentHub 2.0 operator surfaces', async ({ page }) => {
  await page.goto('/management')

  await expect(page.getByRole('heading', { name: 'AgentHub 2.0 Management' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Automation' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Profiles' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Review cycles' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Project memory' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Skill editor' })).toBeVisible()
  await page.getByRole('heading', { name: 'Skill editor' }).click()
  await expect(page.getByText('task-decomposition')).toBeVisible()
})

test('management page supports deep 2.0 operations', async ({ page, request }) => {
  const conversation = await request.post('/api/conversations', {
    data: {
      title: 'Management deep operations',
      mode: 'single',
      agentIds: ['ag_e2e_mock'],
    },
  })
  expect(conversation.ok()).toBeTruthy()
  const conversationBody = (await conversation.json()) as { id?: string; conversation?: { id: string } }
  const conversationId = conversationBody.conversation?.id ?? conversationBody.id
  expect(conversationId).toBeTruthy()

  await request.post('/api/agent-skills', {
    data: {
      name: 'Management Skill',
      description: 'Editable skill from management e2e',
      content: 'Follow the management test playbook.',
      triggerKeywords: ['management', 'ops'],
      tags: ['e2e'],
      agentId: null,
    },
  })
  await request.post('/api/project-memories', {
    data: {
      projectId: 'project-management-e2e',
      type: 'decision',
      content: 'Management memory should be searchable and scoped by project.',
      source: 'user',
    },
  })
  await request.post('/api/review-cycles', {
    data: {
      revieweeAgentId: 'ag_e2e_mock',
      conversationId,
      trigger: 'manual',
      reviewPrompt: 'Review the management e2e flow.',
    },
  })
  await request.post('/api/cron-jobs', {
    data: {
      name: 'management-retry',
      schedule: '1 day',
      agentId: 'ag_e2e_mock',
      conversationId,
      prompt: 'Run management retry flow.',
      skillIds: [],
      enabled: true,
    },
  })
  await request.post('/api/webhook-subscriptions', {
    data: {
      name: 'management-hook',
      path: 'management-hook',
      secret: 'management-secret',
      agentId: 'ag_e2e_mock',
      conversationId,
      prompt: 'Handle management webhook.',
      skillIds: [],
      enabled: true,
    },
  })
  await request.post('/api/notification-channels', {
    data: {
      name: 'management-webhook-channel',
      type: 'webhook',
      config: { url: 'https://example.invalid/hook', secret: 'signed' },
      enabled: true,
    },
  })

  await page.goto('/management')

  await expect(page.getByRole('heading', { name: 'Skill editor' })).toBeVisible()
  await page.getByRole('heading', { name: 'Skill editor' }).click()
  await page.getByRole('button', { name: 'Edit skill' }).first().click()
  await page.getByLabel('Skill name').fill('Management Skill Updated')
  await page.getByLabel('Bind agent ID').fill('ag_e2e_mock')
  await page.getByLabel('Keywords').fill('management, ops, updated')
  await page.getByRole('button', { name: 'Save skill' }).click()
  await expect(page.getByText('Management Skill Updated')).toBeVisible()
  await expect(page.getByText('ag_e2e_mock', { exact: true })).toBeVisible()

  await expect(page.getByRole('heading', { name: 'Project memory' })).toBeVisible()
  await page.getByRole('heading', { name: 'Project memory' }).click()
  await page.getByLabel('Project filter').fill('project-management-e2e')
  await page.getByLabel('Memory search').fill('searchable')
  await expect(page.getByText('Management memory should be searchable')).toBeVisible()
  await page.getByRole('button', { name: 'Archive memory' }).first().click()
  await expect(page.getByText('Management memory should be searchable')).toHaveCount(0)

  await page.getByRole('heading', { name: 'Automation' }).click()
  await page.getByRole('heading', { name: 'Review cycles' }).click()
  await page.getByRole('heading', { name: 'Profiles' }).click()
  await page.getByRole('heading', { name: 'Notifications' }).click()
  await expect(page.getByRole('button', { name: 'Test notification' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Retry cron' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open review' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Resolve approved' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Check active profile' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Test notification' })).toBeVisible()
})
