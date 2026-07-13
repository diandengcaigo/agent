import { expect, test, type Page } from '@playwright/test'

test.describe('V8 human-agent workspace POC', () => {
  test('shows the unified workspace lanes for a seeded project', async ({ page }) => {
    const project = await seedProject(page)

    await page.goto(
      `/v8/workspace?orgId=${encodeURIComponent(project.ownerId)}&projectId=${encodeURIComponent(project.id)}&role=admin`,
    )

    await expect(page.getByRole('heading', { name: /Human-agent workspace/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Project, goal, and human-agent ownership' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Tasks & Agent Execution' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Approval Queue' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Artifacts & Review' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Recovery & Timeline' })).toBeVisible()
    await expect(page.getByText('Open project', { exact: true })).toBeVisible()
    await expect(
      page
        .locator('section', { has: page.getByRole('heading', { name: 'Tasks & Agent Execution' }) })
        .getByRole('heading', { name: 'Draft PRD' }),
    ).toBeVisible()
  })
})

async function seedProject(page: Page) {
  const response = await page.request.post('/api/projects/golden-path', {
    headers: { referer: 'http://localhost/' },
    data: {
      name: 'WP7 Workspace POC Project',
      goal: 'Validate the unified workspace context across projects, tasks, approvals, artifacts, and recovery.',
    },
  })
  if (!response.ok()) {
    throw new Error(`Seed failed (${response.status()}): ${await response.text()}`)
  }
  const body = (await response.json()) as { project: { id: string; ownerId: string; name: string } }
  expect(body.project?.id).toBeTruthy()
  expect(body.project?.ownerId).toBeTruthy()
  return body.project
}
