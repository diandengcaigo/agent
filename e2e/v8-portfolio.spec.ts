import { expect, test, type Page } from '@playwright/test'

test.describe('V8 portfolio trace', () => {
  test('renders goal to portfolio trace and selected task loop', async ({ page }) => {
    const project = await seedProject(page)
    const projectId = project.id

    await page.goto(`/v8/portfolio?projectId=${encodeURIComponent(projectId)}`)

    await expect(page.getByRole('heading', { name: /Goal-to-portfolio orchestration/i })).toBeVisible()
    await expect(page.getByText('live goal → program → project → task trace', { exact: false }).first()).toBeVisible()
    await expect(page.locator('svg').first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Goal clusters and project lanes', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Selected project task loop', exact: true })).toBeVisible()
    await expect(page.getByText(project.name, { exact: true }).first()).toBeVisible()
    await expect(page.getByText('Live dependency rows', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Create' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Claim ready task' })).toBeVisible()

    const projectLinks = page.getByRole('link', { name: /Open project|Open tasks/ })
    await expect(projectLinks.first()).toBeVisible()
  })
})

async function seedProject(page: Page) {
  const response = await page.request.post('/api/projects/golden-path', {
    headers: { referer: 'http://localhost/' },
    data: {
      name: 'V8 Portfolio Trace POC',
      goal: 'Trace goal to program to project to task graph for the V8 portfolio surface.',
    },
  })
  if (!response.ok()) {
    throw new Error(`Seed failed (${response.status()}): ${await response.text()}`)
  }
  const body = (await response.json()) as { project: { id: string; name: string } }
  expect(body.project?.id).toBeTruthy()
  const firstTask = await page.request.post(`/api/projects/${encodeURIComponent(body.project.id)}/tasks`, {
    headers: { referer: 'http://localhost/' },
    data: {
      title: 'Trace goal lane',
      description: 'Build the initial goal lane for the WP2 portfolio trace.',
      kind: 'planning',
    },
  })
  const firstTaskText = await firstTask.text()
  expect(firstTask.ok(), firstTaskText).toBeTruthy()
  const firstTaskBody = JSON.parse(firstTaskText) as { task: { id: string } }
  expect(firstTaskBody.task?.id).toBeTruthy()

  const secondTask = await page.request.post(`/api/projects/${encodeURIComponent(body.project.id)}/tasks`, {
    headers: { referer: 'http://localhost/' },
    data: {
      title: 'Link project execution',
      description: 'Connect the project lane to the execution task loop.',
      kind: 'implementation',
      dependsOnTaskIds: [firstTaskBody.task.id],
    },
  })
  expect(secondTask.ok(), await secondTask.text()).toBeTruthy()

  return body.project
}
