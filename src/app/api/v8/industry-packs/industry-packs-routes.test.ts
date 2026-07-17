import { afterEach, describe, expect, it } from 'vitest'

import { resetV8FeatureFlags } from '@/config/v8-features'

import { GET as getCatalog } from './route'
import { GET as getInstallations } from './installations/route'
import { GET as getPack } from './[slug]/route'
import { POST as postValidate } from './[slug]/validate/route'
import { POST as postInstall } from './[slug]/install/route'
import { POST as postActivate } from './[slug]/activate/route'
import { POST as postDeactivate } from './[slug]/deactivate/route'
import { POST as postUninstall } from './[slug]/uninstall/route'

describe('industry packs api routes', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    resetV8FeatureFlags()
  })

  it('returns the built-in catalog and supports the installation lifecycle', async () => {
    process.env.AGENTHUB_V8_FEATURES =
      'industryPacksEnabled=true,industryPacksInstallation=true,industryPacksUpgrade=false,industryPacksExternalImport=false'
    resetV8FeatureFlags()

    const catalogResponse = await getCatalog(
      new Request('http://localhost/api/v8/industry-packs', {
        headers: { 'x-org-id': 'org-route', 'x-org-role': 'admin' },
      }),
    )
    expect(catalogResponse.status).toBe(200)
    const catalogBody = (await catalogResponse.json()) as { catalog: Array<{ slug: string }> }
    expect(catalogBody.catalog[0]?.slug).toBe('software-delivery-pack')

    const validationResponse = await postValidate(
      new Request('http://localhost/api/v8/industry-packs/software-delivery-pack/validate', {
        method: 'POST',
        headers: { 'x-org-id': 'org-route', 'x-org-role': 'admin' },
      }),
      { params: Promise.resolve({ slug: 'software-delivery-pack' }) },
    )
    expect(validationResponse.status).toBe(200)
    const validationBody = (await validationResponse.json()) as {
      validation: { governance: { capabilityFamily: string; compatibility: { status: string } } }
    }
    expect(validationBody.validation.governance.capabilityFamily).toBe('pack')
    expect(validationBody.validation.governance.compatibility.status).toBe('PASS')

    const installResponse = await postInstall(
      new Request('http://localhost/api/v8/industry-packs/software-delivery-pack/install', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-org-id': 'org-route', 'x-org-role': 'admin' },
        body: JSON.stringify({ installedBy: 'route-test' }),
      }),
      { params: Promise.resolve({ slug: 'software-delivery-pack' }) },
    )
    expect(installResponse.status).toBe(201)

    const activateResponse = await postActivate(
      new Request('http://localhost/api/v8/industry-packs/software-delivery-pack/activate', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-org-id': 'org-route', 'x-org-role': 'admin' },
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ slug: 'software-delivery-pack' }) },
    )
    expect(activateResponse.status).toBe(200)

    const packResponse = await getPack(
      new Request('http://localhost/api/v8/industry-packs/software-delivery-pack', {
        headers: { 'x-org-id': 'org-route', 'x-org-role': 'admin' },
      }),
      { params: Promise.resolve({ slug: 'software-delivery-pack' }) },
    )
    expect(packResponse.status).toBe(200)
    const packBody = (await packResponse.json()) as { pack: { slug: string }; installation: { installation: { status: string } } | null }
    expect(packBody.pack.slug).toBe('software-delivery-pack')
    expect(packBody.installation?.installation.status).toBe('active')

    const deactivateResponse = await postDeactivate(
      new Request('http://localhost/api/v8/industry-packs/software-delivery-pack/deactivate', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-org-id': 'org-route', 'x-org-role': 'admin' },
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ slug: 'software-delivery-pack' }) },
    )
    expect(deactivateResponse.status).toBe(200)

    const uninstallResponse = await postUninstall(
      new Request('http://localhost/api/v8/industry-packs/software-delivery-pack/uninstall', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-org-id': 'org-route', 'x-org-role': 'admin' },
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ slug: 'software-delivery-pack' }) },
    )
    expect(uninstallResponse.status).toBe(200)

    const installationsResponse = await getInstallations(
      new Request('http://localhost/api/v8/industry-packs/installations', {
        headers: { 'x-org-id': 'org-route', 'x-org-role': 'admin' },
      }),
    )
    expect(installationsResponse.status).toBe(200)
    const installationsBody = (await installationsResponse.json()) as {
      installations: Array<{ installation: { status: string } }>
    }
    expect(installationsBody.installations[0]?.installation.status).toBe('uninstalled')
  })

  it('keeps industry pack installations org-scoped', async () => {
    process.env.AGENTHUB_V8_FEATURES =
      'industryPacksEnabled=true,industryPacksInstallation=true,industryPacksUpgrade=false,industryPacksExternalImport=false'
    resetV8FeatureFlags()

    await postInstall(
      new Request('http://localhost/api/v8/industry-packs/software-delivery-pack/install', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-org-id': 'org-route-a', 'x-org-role': 'admin' },
        body: JSON.stringify({ installedBy: 'route-a' }),
      }),
      { params: Promise.resolve({ slug: 'software-delivery-pack' }) },
    )

    const otherOrgPackResponse = await getPack(
      new Request('http://localhost/api/v8/industry-packs/software-delivery-pack', {
        headers: { 'x-org-id': 'org-route-b', 'x-org-role': 'admin' },
      }),
      { params: Promise.resolve({ slug: 'software-delivery-pack' }) },
    )
    expect(otherOrgPackResponse.status).toBe(200)
    const otherOrgBody = (await otherOrgPackResponse.json()) as { installation: unknown }
    expect(otherOrgBody.installation).toBeNull()
  })
})
