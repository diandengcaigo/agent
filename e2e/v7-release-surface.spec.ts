import { expect, test } from '@playwright/test'

test.describe('V7 release surface', () => {
  test('control center, flags, manifest, and capability pages are reachable', async ({ page }) => {
    await page.goto('/v7')
    await expect(page.getByRole('heading', { name: 'V7.0 GA Control Center' })).toBeVisible()
    await expect(page.getByText('Release gates')).toBeVisible()
    await expect(page.getByText('Docs hub')).toBeVisible()

    await page.goto('/v7/flags')
    await expect(page.getByRole('heading', { name: 'V7 Flag Registry' })).toBeVisible()
    await expect(page.getByText('FEATURE_V7_PROTOCOL_HUB')).toBeVisible()
    await expect(page.getByText('false')).toBeVisible()

    await page.goto('/v7/docs/release-manifest')
    await expect(page.getByRole('heading', { name: 'Release Manifest' })).toBeVisible()
    await expect(page.getByText('Protocol Hub')).toBeVisible()
    await expect(page.getByText('FEATURE_V7_AUTO_ROUTER')).toBeVisible()

    await page.goto('/v7/capabilities/trusted-marketplace')
    await expect(page.getByRole('heading', { name: 'Trusted Marketplace' })).toBeVisible()
    await expect(page.getByText('Evidence checklist')).toBeVisible()
    await expect(page.getByText('Signature')).toBeVisible()
  })
})
