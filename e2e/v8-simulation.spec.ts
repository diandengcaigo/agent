import { test, expect } from '@playwright/test'

test.describe('V8 enterprise digital twin POC', () => {
  test('renders a read-only simulation workspace with deterministic evidence', async ({ page }) => {
    await page.goto('/v8/simulation')

    await expect(page.getByText('Enterprise digital twin')).toBeVisible()
    await expect(page.getByText('Read-only control surface')).toBeVisible()
    await expect(page.getByText('Deterministic result')).toBeVisible()
    await expect(page.getByText('Evidence trail')).toBeVisible()
    await expect(page.getByText('Baseline versus simulated')).toBeVisible()
  })
})

