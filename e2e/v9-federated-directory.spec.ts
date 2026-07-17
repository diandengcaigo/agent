import { expect, test, type Page } from '@playwright/test'

const BASE = 'http://localhost:3000'

test.describe('V9 federated directory POC', () => {
  test('covers the gate matrix and main directory path', async ({ page }) => {
    await expectLocked(page, '/v9/directory?v8Federation=false&v9FederatedDirectory=false')
    await expectLocked(page, '/v9/directory?v8Federation=true&v9FederatedDirectory=false')
    await expectLocked(page, '/v9/directory?v8Federation=false&v9FederatedDirectory=true')

    await seedFederationPartner(page, 'org-v9-dir-a', 'Partner Directory Org A')
    await seedSkill(page, 'V9 Directory Skill')
    await seedIndustryPackInstallation(page, 'org-v9-dir-a')

    await page.goto('/v9/directory?v8Federation=true&v9FederatedDirectory=true&orgId=org-v9-dir-a&role=admin')

    await expect(page.getByRole('heading', { name: /Federated Partner and Capability Directory/i })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Partners' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Capabilities' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Partners' })).toHaveAttribute('aria-selected', 'true')

    await expect(page.getByText('Partner Directory Org A', { exact: false })).toBeVisible()

    await page.getByRole('tab', { name: 'Capabilities' }).click()
    await expect(page.getByRole('tab', { name: 'Capabilities' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByText('V9 Directory Skill', { exact: true })).toBeVisible()
    await expect(page.getByText('Software Delivery Pack', { exact: true })).toBeVisible()
    await expect(page.getByText('installed', { exact: false })).toBeVisible()

    await page.goto(
      '/v9/directory?v8Federation=true&v9FederatedDirectory=true&orgId=org-v9-dir-a&role=admin&capabilityId=pack%3Asoftware-delivery-pack',
    )
    await expect(page.getByText('Selected capability', { exact: false })).toBeVisible()
    await expect(page.getByText('Trust bundle', { exact: false })).toBeVisible()

    await page.getByLabel('Search directory').fill('Partner Directory Org A')
    await page.getByRole('button', { name: 'Search' }).click()
    await expect(page).toHaveURL(/q=Partner\+Directory\+Org\+A/)
    await expect(page.getByText('Partner Directory Org A', { exact: false })).toBeVisible()

    const apiLocked = await page.request.get(
      '/api/v9/directory?orgId=org-v9-dir-a&v8Federation=true&v9FederatedDirectory=false',
    )
    expect(apiLocked.status()).toBe(404)
  })

  test('keeps org isolation for partner and pack projections', async ({ page }) => {
    const partner = await seedFederationPartner(page, 'org-v9-dir-a', 'Partner Scoped Org A')
    await seedIndustryPackInstallation(page, 'org-v9-dir-a')

    const orgAResponse = await page.request.get('/api/v9/directory?orgId=org-v9-dir-a&role=admin&v8Federation=true&v9FederatedDirectory=true', {
      headers: {
        'x-org-id': 'org-v9-dir-a',
        'x-org-role': 'admin',
      },
    })
    expect(orgAResponse.ok(), await orgAResponse.text()).toBeTruthy()
    const orgABody = (await orgAResponse.json()) as {
      partners: Array<{ id: string }>
      capabilities: Array<{ id: string; installationStatus: string | null }>
    }
    expect(orgABody.partners.some((item) => item.id === partner.id)).toBe(true)
    expect(orgABody.capabilities.some((item) => item.id === 'pack:software-delivery-pack' && item.installationStatus === 'installed')).toBe(true)

    const orgBResponse = await page.request.get('/api/v9/directory?orgId=org-v9-dir-b&role=admin&v8Federation=true&v9FederatedDirectory=true', {
      headers: {
        'x-org-id': 'org-v9-dir-b',
        'x-org-role': 'admin',
      },
    })
    expect(orgBResponse.ok(), await orgBResponse.text()).toBeTruthy()
    const orgBBody = (await orgBResponse.json()) as {
      partners: Array<{ id: string }>
      capabilities: Array<{ id: string; installationStatus: string | null }>
    }
    expect(orgBBody.partners.some((item) => item.id === partner.id)).toBe(false)
    expect(orgBBody.capabilities.some((item) => item.id === 'pack:software-delivery-pack' && item.installationStatus === 'installed')).toBe(false)

    const missingDetail = await page.request.get(
      `/api/v9/directory/partners/${encodeURIComponent(partner.id)}?orgId=org-v9-dir-b&role=admin&v8Federation=true&v9FederatedDirectory=true`,
      {
        headers: {
          'x-org-id': 'org-v9-dir-b',
          'x-org-role': 'admin',
        },
      },
    )
    expect(missingDetail.status()).toBe(404)
  })

  test('surfaces suspended revoked and deprecated lifecycle states', async ({ page }) => {
    const suspendedPartner = await seedFederationPartner(page, 'org-v9-lifecycle', 'Partner Suspended')
    const revokedPartner = await seedFederationPartner(page, 'org-v9-lifecycle', 'Partner Revoked')
    await seedIndustryPackInstallation(page, 'org-v9-lifecycle')
    await deactivateIndustryPack(page, 'org-v9-lifecycle')

    await suspendFederationPartner(page, 'org-v9-lifecycle', suspendedPartner.id)
    await revokeFederationPartner(page, 'org-v9-lifecycle', revokedPartner.id)

    await page.goto('/v9/directory?v8Federation=true&v9FederatedDirectory=true&orgId=org-v9-lifecycle&role=admin')

    await expect(page.getByText('Partner Suspended', { exact: false }).first()).toBeVisible()
    await expect(page.getByText('Partner Revoked', { exact: false }).first()).toBeVisible()
    await expect(page.getByText('Suspended partner', { exact: false })).toBeVisible()
    await expect(page.getByText('Revoked partner', { exact: false })).toBeVisible()

    await page.getByRole('tab', { name: 'Capabilities' }).click()
    await expect(page.getByText('Deprecated capability', { exact: false })).toBeVisible()
    await uninstallIndustryPack(page, 'org-v9-lifecycle')
    await page.reload()
    await page.getByRole('tab', { name: 'Capabilities' }).click()
    await expect(page.getByText('Revoked capability', { exact: false })).toBeVisible()
  })
})

async function expectLocked(page: Page, path: string) {
  const response = await page.goto(path)
  expect(response?.ok() ?? false).toBe(true)
  await expect(page.getByRole('heading', { name: 'Directory route is locked', exact: true })).toBeVisible()
}

async function seedFederationPartner(page: Page, organizationId: string, name: string) {
  const createResponse = await page.request.post('/api/v8/federation/partners', {
    headers: {
      'content-type': 'application/json',
      'x-org-id': organizationId,
      'x-org-role': 'admin',
    },
    data: {
      organizationId,
      role: 'admin',
      name,
      partnerType: 'external',
      contactRef: `${organizationId}@example.com`,
      notes: 'Directory e2e seed.',
    },
  })
  if (!createResponse.ok()) {
    throw new Error(`Partner seed failed (${createResponse.status()}): ${await createResponse.text()}`)
  }
  const createBody = (await createResponse.json()) as { partner: { id: string } }
  const partnerId = createBody.partner.id

  await page.request.post(`/api/v8/federation/partners/${encodeURIComponent(partnerId)}/evidence`, {
    headers: {
      'content-type': 'application/json',
      'x-org-id': organizationId,
      'x-org-role': 'admin',
    },
    data: {
      organizationId,
      role: 'admin',
      evidenceType: 'IDENTITY',
      sourceRef: `partner-evidence://${partnerId}/identity`,
      checksum: `${partnerId}-identity`,
      verificationStatus: 'verified',
    },
  })

  await page.request.post(`/api/v8/federation/partners/${encodeURIComponent(partnerId)}/review`, {
    headers: {
      'content-type': 'application/json',
      'x-org-id': organizationId,
      'x-org-role': 'admin',
    },
    data: {
      organizationId,
      role: 'admin',
    },
  })

  await page.request.post(`/api/v8/federation/partners/${encodeURIComponent(partnerId)}/boundary`, {
    headers: {
      'content-type': 'application/json',
      'x-org-id': organizationId,
      'x-org-role': 'admin',
    },
    data: {
      organizationId,
      role: 'admin',
      allowedOrganizations: [organizationId],
      allowedProjects: ['project-v9-dir'],
      allowedCapabilities: ['project.read', 'task.submit'],
      allowedTools: ['workspace:read'],
      dataClassification: 'internal',
      rateLimitProfile: 'standard',
      approvalProfile: 'human-confirmation',
    },
  })

  await page.request.post(`/api/v8/federation/partners/${encodeURIComponent(partnerId)}/credentials`, {
    headers: {
      'content-type': 'application/json',
      'x-org-id': organizationId,
      'x-org-role': 'admin',
    },
    data: {
      organizationId,
      role: 'admin',
      credentialType: 'restricted',
      scopeHash: `${partnerId}-scope`,
      expiresAt: Date.now() + 86_400_000,
    },
  })

  return { id: partnerId, name }
}

async function seedSkill(page: Page, name: string) {
  const response = await page.request.post('/api/agent-skills', {
    headers: {
      'content-type': 'application/json',
      Origin: BASE,
    },
    data: {
      name,
      description: 'Seeded for directory e2e coverage.',
      content: '# skill\n- deterministic\n',
      triggerKeywords: ['directory', 'e2e'],
      tags: ['v9', 'directory'],
    },
  })

  if (!response.ok()) {
    throw new Error(`Skill seed failed (${response.status()}): ${await response.text()}`)
  }
}

async function seedIndustryPackInstallation(page: Page, organizationId: string) {
  const response = await page.request.post('/api/v8/industry-packs/software-delivery-pack/install', {
    headers: {
      'content-type': 'application/json',
      'x-org-id': organizationId,
      'x-org-role': 'admin',
    },
    data: {
      installedBy: 'directory-e2e',
    },
  })

  if (!response.ok()) {
    throw new Error(`Industry pack seed failed (${response.status()}): ${await response.text()}`)
  }
}

async function deactivateIndustryPack(page: Page, organizationId: string) {
  const response = await page.request.post('/api/v8/industry-packs/software-delivery-pack/deactivate', {
    headers: {
      'content-type': 'application/json',
      'x-org-id': organizationId,
      'x-org-role': 'admin',
    },
    data: {
      deactivatedBy: 'directory-e2e',
    },
  })

  if (!response.ok()) {
    throw new Error(`Industry pack deactivate failed (${response.status()}): ${await response.text()}`)
  }
}

async function uninstallIndustryPack(page: Page, organizationId: string) {
  const response = await page.request.post('/api/v8/industry-packs/software-delivery-pack/uninstall', {
    headers: {
      'content-type': 'application/json',
      'x-org-id': organizationId,
      'x-org-role': 'admin',
    },
    data: {
      reason: 'directory-e2e',
    },
  })

  if (!response.ok()) {
    throw new Error(`Industry pack uninstall failed (${response.status()}): ${await response.text()}`)
  }
}

async function suspendFederationPartner(page: Page, organizationId: string, partnerId: string) {
  const response = await page.request.post(`/api/v8/federation/partners/${encodeURIComponent(partnerId)}/suspend`, {
    headers: {
      'content-type': 'application/json',
      'x-org-id': organizationId,
      'x-org-role': 'admin',
    },
    data: {
      organizationId,
      role: 'admin',
    },
  })

  if (!response.ok()) {
    throw new Error(`Partner suspend failed (${response.status()}): ${await response.text()}`)
  }
}

async function revokeFederationPartner(page: Page, organizationId: string, partnerId: string) {
  const response = await page.request.post(`/api/v8/federation/partners/${encodeURIComponent(partnerId)}/revoke`, {
    headers: {
      'content-type': 'application/json',
      'x-org-id': organizationId,
      'x-org-role': 'admin',
    },
    data: {
      organizationId,
      role: 'admin',
    },
  })

  if (!response.ok()) {
    throw new Error(`Partner revoke failed (${response.status()}): ${await response.text()}`)
  }
}
