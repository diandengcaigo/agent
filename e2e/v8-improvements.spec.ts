import { expect, test, type Page } from '@playwright/test'

test.describe('V8 self-improvement POC', () => {
  test('renders the controlled self-improvement first POC trace', async ({ page }) => {
    const project = await seedProject(page)

    await page.goto('/v8/improvements')

    await expect(page.getByRole('heading', { name: /Controlled self-improvement/i })).toBeVisible()
    await expect(page.getByText('first POC trace', { exact: false }).first()).toBeVisible()
    await expect(page.getByText('proposal → sandbox → eval → approval → canary → rollback', { exact: false }).first()).toBeVisible()
    await expect(page.getByText(project.name, { exact: true }).first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Deterministic comparison', exact: true })).toBeVisible()
    await expect(page.getByText('Feature flags', { exact: true })).toBeVisible()
    await expect(page.getByText('controlled preview', { exact: false }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: 'Open governance controls' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Trace goal to portfolio' })).toBeVisible()
  })
})

async function seedProject(page: Page) {
  const response = await page.request.post('/api/projects/golden-path', {
    headers: { referer: 'http://localhost/' },
    data: {
      name: 'WP3 Self-Improvement POC',
      goal: 'Validate a controlled improvement loop with sandbox, eval, approval, and rollback evidence.',
    },
  })
  if (!response.ok()) {
    throw new Error(`Seed failed (${response.status()}): ${await response.text()}`)
  }
  const body = (await response.json()) as { project: { id: string; name: string } }
  expect(body.project?.id).toBeTruthy()

  return body.project
}
