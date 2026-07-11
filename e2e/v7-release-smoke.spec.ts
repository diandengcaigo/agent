import { expect, test } from '@playwright/test'

test.describe('V7 release smoke', () => {
  test('smoke surfaces and static docs are reachable', async ({ page }) => {
    await page.goto('/v7')
    await expect(page.getByText('V7.0 GA Control Center')).toBeVisible()
    await expect(page.getByRole('heading', { name: '从 V3-V6 产品化补齐，推进到 V7 客户交付' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Release gates' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Docs hub' })).toBeVisible()

    await page.goto('/v7/flags')
    await expect(page.getByRole('heading', { name: 'V7 Flag Registry' })).toBeVisible()
    await expect(page.getByText('FEATURE_V7_PROTOCOL_HUB')).toBeVisible()
    await expect(page.getByRole('row').filter({ hasText: 'Protocol Hub' }).getByText('false')).toBeVisible()

    await page.goto('/v7/capabilities')
    await expect(page.getByRole('heading', { name: 'V7 Capabilities' })).toBeVisible()
    await expect(page.getByText('Flag registry')).toBeVisible()
    await expect(page.getByText('Release manifest')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Protocol Hub' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Trust Domains' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Trust Contract' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Federated Mesh' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Multi-Cluster' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Global Event Fabric' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Sovereign Data' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Protocol Lab' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Auto Router' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Partner Billing' })).toBeVisible()

    await page.goto('/v7/docs')
    await expect(page.getByRole('heading', { name: 'V7 Docs Hub' })).toBeVisible()
    await expect(page.getByText('Release Note')).toBeVisible()
    await expect(page.getByText('Release Manifest')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Flags Registry' })).toBeVisible()

    await page.goto('/v7/docs/release-manifest')
    await expect(page.getByRole('heading', { name: 'Release Manifest', exact: true })).toBeVisible()
    await expect(page.getByText('docs/v7/v7-release-manifest.md')).toBeVisible()
    await expect(page.getByText('V7 各能力的发布范围、阶段和证据清单。')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Capability matrix' })).toBeVisible()

    await page.goto('/v7/docs/release-note')
    await expect(page.getByRole('heading', { name: 'Release Note', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'AgentHub V7.0 GA Release Note', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Included capability families' })).toBeVisible()

    const staticCapabilityPages = [
    ] as const

    for (const { href, title } of staticCapabilityPages) {
      await page.goto(href)
      await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
      await expect(page.getByText('Plan summary')).toBeVisible()
      await expect(page.getByText('Evidence checklist')).toBeVisible()
      await expect(page.getByText('Env flag:')).toBeVisible()
    }
  })
})
