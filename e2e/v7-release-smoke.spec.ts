import { expect, test } from '@playwright/test'

test.describe('V7 release smoke', () => {
  test('smoke surfaces and static docs are reachable', async ({ page }) => {
    await page.goto('/v7')
    await expect(page.getByText('V7.0 GA Control Center')).toBeVisible()
    await expect(page.getByRole('heading', { name: '把 federation 计划变成一张可以直接交付的 runtime 指挥台' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Release gates' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '文档与入口' })).toBeVisible()

    await page.goto('/v7/flags')
    await expect(page.getByRole('heading', { name: 'V7 的开关面板，继续保持 运行态一致' })).toBeVisible()
    await expect(page.getByText('FEATURE_V7_PROTOCOL_HUB')).toBeVisible()
    await expect(page.getByRole('row').filter({ hasText: 'Protocol Hub' }).getByText('false')).toBeVisible()

    await page.goto('/v7/capabilities')
    await expect(page.getByRole('heading', { name: 'V7 的能力面板，继续保持 runtime 真实感' })).toBeVisible()
    await expect(page.getByText('Flag registry')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Release manifest', exact: true })).toBeVisible()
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
    await expect(page.getByRole('heading', { name: '文档页也要像 runtime 面板一样好扫读' })).toBeVisible()
    await expect(page.locator('a[href="/v7/docs/release-note"]').first()).toBeVisible()
    await expect(page.locator('a[href="/v7/docs/release-manifest"]').first()).toBeVisible()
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
  })
})
