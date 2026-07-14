import { expect, test } from '@playwright/test'

const ROUTES = [
  '/v8',
  '/v8/capabilities',
  '/v8/docs',
  '/v8/poc',
  '/v8/poc/sprint-0',
  '/v8/poc/sprint-1',
  '/v8/portfolio',
  '/v8/improvements',
  '/v8/memory',
  '/v8/digital-twin',
  '/v8/simulation',
  '/v8/compliance',
  '/v8/workspace',
  '/v8/skills',
  '/v8/industry-packs',
  '/v8/commercialization',
  '/v8/self-improvement',
  '/v8/federation',
] as const

test.describe('V8 release smoke', () => {
  for (const route of ROUTES) {
    test(`route is reachable: ${route}`, async ({ page }) => {
      const response = await page.goto(route)
      expect(response?.ok(), `expected ${route} to return a 2xx response`).toBe(true)
      await expect(page.locator('body')).toBeVisible()
    })
  }
})
