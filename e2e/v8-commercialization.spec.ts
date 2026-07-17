import { expect, test } from '@playwright/test'

test.describe('V8 commercialization POC', () => {
  test('creates and updates scoped settlement and budget evidence', async ({ page }) => {
    const project = await seedProject()

    await page.goto(
      `/v8/commercialization?orgId=${encodeURIComponent(project.ownerId)}&projectId=${encodeURIComponent(project.id)}&role=admin`,
    )

    await expect(page.getByRole('heading', { name: /Commercialization/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Commercial operations' }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Create settlement', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Create budget', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Cost, budget, and lineage' })).toBeVisible()

    await page.getByLabel('Partner name').fill('Delivery Partner')
    await page.getByLabel('Usage units').fill('12')
    await page.getByLabel('Amount micros').fill('4200000')
    await page.getByLabel('Currency').fill('USD')
    await page.getByRole('button', { name: 'Create settlement', exact: true }).click()
    await expect(page.getByText('Delivery Partner · draft', { exact: false }).nth(1)).toBeVisible()

    await page.getByRole('button', { name: 'Update selected', exact: true }).click()
    await expect(page.getByText('Delivery Partner · settled', { exact: false }).nth(1)).toBeVisible()

    await page.getByLabel('Budget name').fill('Commercialization Budget')
    await page.getByLabel('Limit micros').fill('10000000')
    await page.getByRole('button', { name: 'Create budget', exact: true }).click()
    await expect(page.getByText('Budget created', { exact: false })).toBeVisible()

    const budgetResponse = await page.request.get(
      `/api/v8/commercialization/budgets?orgId=${encodeURIComponent(project.ownerId)}&projectId=${encodeURIComponent(project.id)}&role=admin`,
      {
        headers: {
          'x-org-id': project.ownerId,
          'x-project-id': project.id,
          'x-org-role': 'admin',
        },
      },
    )
    expect(budgetResponse.ok(), await budgetResponse.text()).toBeTruthy()
    const budgetBody = (await budgetResponse.json()) as { budgets: Array<{ name: string }> }
    expect(budgetBody.budgets.some((budget) => budget.name === 'Commercialization Budget')).toBe(true)

    await expect(page.getByRole('link', { name: 'View commercialization API', exact: true })).toBeVisible({ timeout: 25000 })
  })
})

async function seedProject() {
  const response = await fetch('http://localhost:3100/api/projects', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      referer: 'http://localhost/',
      'x-org-id': 'local-user',
    },
    body: JSON.stringify({
      name: 'WP10 Commercialization POC Project',
      goal: 'Validate scoped commercial settlement, cost, and budget evidence from the runtime.',
    }),
  })
  const text = await response.text()
  expect(response.ok, text).toBeTruthy()
  const body = JSON.parse(text) as { project: { id: string; ownerId: string; name: string } }
  expect(body.project?.id).toBeTruthy()
  expect(body.project?.ownerId).toBeTruthy()
  return body.project
}
