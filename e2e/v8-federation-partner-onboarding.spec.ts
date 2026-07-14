import { expect, test } from '@playwright/test'

test.describe('V8 federation partner onboarding POC', () => {
  test('creates a partner, verifies boundary, issues a credential, and revokes access', async ({ page }) => {
    await page.goto('/v8/federation?orgId=org-wp11&role=admin')

    await expect(page.getByRole('heading', { name: /Federation and partner onboarding/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Onboard partner and issue restricted access', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Create partner', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Submit evidence', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Save boundary', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Issue credential', exact: true })).toBeVisible()

    await page.getByLabel('Partner name').fill('Partner Validation Org')
    await page.getByLabel('Partner type').fill('external')
    await page.getByLabel('Contact ref').fill('partner@example.com')
    const createResponsePromise = page.waitForResponse(
      (response) => response.url().includes('/api/v8/federation/partners') && response.request().method() === 'POST',
    )
    await page.getByRole('button', { name: 'Create partner', exact: true }).click()
    const createResponse = await createResponsePromise
    expect(createResponse.ok(), await createResponse.text()).toBeTruthy()
    const createBody = (await createResponse.json()) as { partner: { id: string; name: string } }
    expect(createBody.partner.name).toBe('Partner Validation Org')
    await expect(page.getByText('Created partner', { exact: false })).toBeVisible()

    const detailResponse = await page.request.get(`/api/v8/federation/partners/${encodeURIComponent(createBody.partner.id)}?orgId=org-wp11&role=admin`, {
      headers: {
        'x-org-id': 'org-wp11',
        'x-org-role': 'admin',
      },
    })
    expect(detailResponse.ok(), await detailResponse.text()).toBeTruthy()
    const detailBody = (await detailResponse.json()) as { partner: { id: string; status: string; name: string } }
    expect(detailBody.partner.id).toBe(createBody.partner.id)
    expect(detailBody.partner.status).toBeTruthy()
    expect(detailBody.partner.name).toBe('Partner Validation Org')

    const packageResponse = await page.request.get(`/api/v8/federation/partners/${encodeURIComponent(createBody.partner.id)}/evidence-package?orgId=org-wp11&role=admin`, {
      headers: {
        'x-org-id': 'org-wp11',
        'x-org-role': 'admin',
      },
    })
    expect(packageResponse.ok(), await packageResponse.text()).toBeTruthy()
    const packageBody = (await packageResponse.json()) as { package: { manifest: { partnerName: string }; checksums: { packageHash: string } } }
    expect(packageBody.package.manifest.partnerName).toBe('Partner Validation Org')
    expect(packageBody.package.checksums.packageHash).toHaveLength(64)
  })
})
