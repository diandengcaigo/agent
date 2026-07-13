import { afterEach, describe, expect, it } from 'vitest'

import { resetV8FeatureFlags } from '@/config/v8-features'

import {
  activateIndustryPack,
  deactivateIndustryPack,
  getIndustryPack,
  getIndustryPackInstallation,
  installIndustryPack,
  isIndustryPackExternalImportEnabled,
  isIndustryPackInstallationEnabled,
  isIndustryPacksEnabled,
  listIndustryPackCatalogView,
  listIndustryPackInstallations,
  uninstallIndustryPack,
  validateIndustryPackInstallation,
} from './index'

describe('industry pack service', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    resetV8FeatureFlags()
  })

  it('exposes the built-in software delivery pack and org-scoped lifecycle', async () => {
    process.env.AGENTHUB_V8_FEATURES =
      'industryPacksEnabled=true,industryPacksInstallation=true,industryPacksUpgrade=false,industryPacksExternalImport=false'
    resetV8FeatureFlags()

    expect(isIndustryPacksEnabled()).toBe(true)
    expect(isIndustryPackInstallationEnabled()).toBe(true)
    expect(isIndustryPackExternalImportEnabled()).toBe(false)

    const pack = getIndustryPack('software-delivery-pack')
    expect(pack?.slug).toBe('software-delivery-pack')

    const validation = validateIndustryPackInstallation({
      organizationId: 'org-industry-service',
      role: 'admin',
      slug: 'software-delivery-pack',
    })
    expect(validation.status).toBe('PASS')

    const catalogView = await listIndustryPackCatalogView({
      organizationId: 'org-industry-service',
      role: 'admin',
    })
    expect(catalogView.catalog[0]?.slug).toBe('software-delivery-pack')

    const installation = await installIndustryPack({
      organizationId: 'org-industry-service',
      role: 'admin',
      slug: 'software-delivery-pack',
      installedBy: 'test-user',
    })
    expect(installation.installation.status).toBe('installed')
    expect(installation.installation.installedBy).toBe('test-user')
    expect(installation.validation.status).toBe('PASS')

    const activated = await activateIndustryPack({
      organizationId: 'org-industry-service',
      role: 'admin',
      slug: 'software-delivery-pack',
    })
    expect(activated.installation.status).toBe('active')

    const detail = await getIndustryPackInstallation('org-industry-service', 'software-delivery-pack', 'admin')
    expect(detail?.isActive).toBe(true)
    expect(detail?.evidence.manifestHash).toBeTruthy()

    const deactivated = await deactivateIndustryPack({
      organizationId: 'org-industry-service',
      role: 'admin',
      slug: 'software-delivery-pack',
    })
    expect(deactivated.installation.status).toBe('inactive')

    const uninstalled = await uninstallIndustryPack({
      organizationId: 'org-industry-service',
      role: 'admin',
      slug: 'software-delivery-pack',
    })
    expect(uninstalled.installation.status).toBe('uninstalled')

    const installationList = await listIndustryPackInstallations('org-industry-service', 'admin')
    expect(installationList[0]?.installation.status).toBe('uninstalled')
  })

  it('keeps installations org-scoped', async () => {
    process.env.AGENTHUB_V8_FEATURES =
      'industryPacksEnabled=true,industryPacksInstallation=true,industryPacksUpgrade=false,industryPacksExternalImport=false'
    resetV8FeatureFlags()

    await installIndustryPack({
      organizationId: 'org-industry-a',
      role: 'admin',
      slug: 'software-delivery-pack',
      installedBy: 'org-a',
    })

    const otherOrgDetail = await getIndustryPackInstallation('org-industry-b', 'software-delivery-pack', 'admin')
    expect(otherOrgDetail).toBeNull()
  })
})
