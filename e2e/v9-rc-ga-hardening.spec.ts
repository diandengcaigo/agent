import { expect, test } from '@playwright/test'

const ROUTES = [
  ['/v9/cost', 'Cost boundary route is locked'],
  ['/v9/usage', 'Cost boundary route is locked'],
  ['/v9/settlement', 'Settlement route is locked'],
  ['/v9/validation', 'Validation route is locked'],
] as const

test.describe('V9 RC / GA hardening release smoke', () => {
  for (const [route, heading] of ROUTES) {
    test(`route remains reachable: ${route}`, async ({ page }) => {
      const response = await page.goto(route)
      expect(response?.ok(), `expected ${route} to return a 2xx response`).toBe(true)
      await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
      await expect(page.locator('body')).toBeVisible()
    })
  }
})
