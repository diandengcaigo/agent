import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { resetV8FeatureFlags } from '@/config/v8-features'

import { GET as listFederationPartners, POST as createFederationPartner } from './partners/route'
import { GET as getFederationPartner, PATCH as patchFederationPartner } from './partners/[id]/route'
import { POST as submitFederationPartnerEvidence } from './partners/[id]/evidence/route'
import { POST as reviewFederationPartner } from './partners/[id]/review/route'
import { POST as configureFederationBoundary } from './partners/[id]/boundary/route'
import { POST as issueFederationCredential } from './partners/[id]/credentials/route'
import { POST as activateFederationPartner } from './partners/[id]/activate/route'
import { POST as suspendFederationPartner } from './partners/[id]/suspend/route'
import { POST as resumeFederationPartner } from './partners/[id]/resume/route'
import { POST as revokeFederationPartner } from './partners/[id]/revoke/route'
import { POST as testFederationBoundary } from './partners/[id]/test-boundary/route'
import { GET as getFederationEvidencePackage } from './partners/[id]/evidence-package/route'
import { GET as getFederationLineage } from './partners/[id]/lineage/route'

describe('federation api routes', () => {
  beforeEach(() => {
    process.env.AGENTHUB_V8_FEATURES =
      'federationEnabled=true,federationPartnerOnboarding=true,federationBoundaryEnforcement=true,federationCredentialIssuance=true,federationEvidencePackage=true'
    resetV8FeatureFlags()
  })

  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    resetV8FeatureFlags()
  })

  it('returns a controlled unavailable response when federation is disabled', async () => {
    delete process.env.AGENTHUB_V8_FEATURES
    resetV8FeatureFlags()

    const response = await listFederationPartners(new Request('http://localhost/api/v8/federation/partners?orgId=org-disabled'))
    expect(response.status).toBe(404)
  })

  it('supports a controlled partner onboarding and boundary flow', async () => {
    const scopeHeaders = {
      'content-type': 'application/json',
      'x-org-id': 'org-wp11',
      'x-org-role': 'admin',
    }

    const createResponse = await createFederationPartner(
      new Request('http://localhost/api/v8/federation/partners', {
        method: 'POST',
        headers: scopeHeaders,
        body: JSON.stringify({
          organizationId: 'org-wp11',
          role: 'admin',
          name: 'Partner Validation Org',
          partnerType: 'external',
          contactRef: 'partner@example.com',
          notes: 'Controlled onboarding first POC.',
        }),
      }),
    )
    expect(createResponse.status).toBe(201)
    const createBody = (await createResponse.json()) as { partner: { id: string; status: string } }
    expect(createBody.partner.status).toBe('DRAFT')

    const partnerId = createBody.partner.id

    const patchResponse = await patchFederationPartner(
      new Request(`http://localhost/api/v8/federation/partners/${partnerId}`, {
        method: 'PATCH',
        headers: scopeHeaders,
        body: JSON.stringify({
          organizationId: 'org-wp11',
          role: 'admin',
          id: partnerId,
          name: 'Partner Validation Org v2',
        }),
      }),
      { params: Promise.resolve({ id: partnerId }) },
    )
    expect(patchResponse.status).toBe(200)

    const evidenceResponse = await submitFederationPartnerEvidence(
      new Request(`http://localhost/api/v8/federation/partners/${partnerId}/evidence`, {
        method: 'POST',
        headers: scopeHeaders,
        body: JSON.stringify({
          organizationId: 'org-wp11',
          role: 'admin',
          evidenceType: 'IDENTITY',
          sourceRef: 'partner-evidence://identity',
          checksum: 'identity-checksum',
          verificationStatus: 'verified',
          notes: 'Verified identity evidence.',
        }),
      }),
      { params: Promise.resolve({ id: partnerId }) },
    )
    expect(evidenceResponse.status).toBe(201)

    const reviewResponse = await reviewFederationPartner(
      new Request(`http://localhost/api/v8/federation/partners/${partnerId}/review`, {
        method: 'POST',
        headers: scopeHeaders,
        body: JSON.stringify({ organizationId: 'org-wp11', role: 'admin' }),
      }),
      { params: Promise.resolve({ id: partnerId }) },
    )
    expect(reviewResponse.status).toBe(200)

    const boundaryResponse = await configureFederationBoundary(
      new Request(`http://localhost/api/v8/federation/partners/${partnerId}/boundary`, {
        method: 'POST',
        headers: scopeHeaders,
        body: JSON.stringify({
          organizationId: 'org-wp11',
          role: 'admin',
          allowedOrganizations: ['org-wp11'],
          allowedProjects: ['project-wp11'],
          allowedCapabilities: ['task.submit', 'project.read'],
          allowedTools: ['workspace:read'],
          dataClassification: 'internal',
          rateLimitProfile: 'standard',
          approvalProfile: 'human-confirmation',
        }),
      }),
      { params: Promise.resolve({ id: partnerId }) },
    )
    expect(boundaryResponse.status).toBe(201)

    const credentialResponse = await issueFederationCredential(
      new Request(`http://localhost/api/v8/federation/partners/${partnerId}/credentials`, {
        method: 'POST',
        headers: scopeHeaders,
        body: JSON.stringify({
          organizationId: 'org-wp11',
          role: 'admin',
          credentialType: 'restricted',
          scopeHash: 'scope-hash',
          expiresAt: Date.now() + 86_400_000,
        }),
      }),
      { params: Promise.resolve({ id: partnerId }) },
    )
    expect(credentialResponse.status).toBe(201)

    const activateResponse = await activateFederationPartner(
      new Request(`http://localhost/api/v8/federation/partners/${partnerId}/activate`, {
        method: 'POST',
        headers: scopeHeaders,
        body: JSON.stringify({ organizationId: 'org-wp11', role: 'admin' }),
      }),
      { params: Promise.resolve({ id: partnerId }) },
    )
    expect(activateResponse.status).toBe(200)

    const boundaryTestResponse = await testFederationBoundary(
      new Request(`http://localhost/api/v8/federation/partners/${partnerId}/test-boundary`, {
        method: 'POST',
        headers: scopeHeaders,
        body: JSON.stringify({ organizationId: 'org-wp11', role: 'admin', scenario: 'baseline' }),
      }),
      { params: Promise.resolve({ id: partnerId }) },
    )
    expect(boundaryTestResponse.status).toBe(200)
    const boundaryTestBody = (await boundaryTestResponse.json()) as { verification: { result: string; checks: Array<{ result: string }> } }
    expect(boundaryTestBody.verification.result).toBe('PASS')
    expect(boundaryTestBody.verification.checks.every((check) => ['PASS', 'FAIL', 'WARN'].includes(check.result))).toBe(true)

    const packageResponse = await getFederationEvidencePackage(
      new Request(`http://localhost/api/v8/federation/partners/${partnerId}/evidence-package?orgId=org-wp11&role=admin`, {
        headers: scopeHeaders,
      }),
      { params: Promise.resolve({ id: partnerId }) },
    )
    expect(packageResponse.status).toBe(200)
    const packageBody = (await packageResponse.json()) as { package: { manifest: { partnerId: string }; checksums: { manifestHash: string } } }
    expect(packageBody.package.manifest.partnerId).toBe(partnerId)
    expect(packageBody.package.checksums.manifestHash).toHaveLength(64)

    const lineageResponse = await getFederationLineage(
      new Request(`http://localhost/api/v8/federation/partners/${partnerId}/lineage?orgId=org-wp11&role=admin`, {
        headers: scopeHeaders,
      }),
      { params: Promise.resolve({ id: partnerId }) },
    )
    expect(lineageResponse.status).toBe(200)

    const suspendResponse = await suspendFederationPartner(
      new Request(`http://localhost/api/v8/federation/partners/${partnerId}/suspend`, {
        method: 'POST',
        headers: scopeHeaders,
        body: JSON.stringify({ organizationId: 'org-wp11', role: 'admin' }),
      }),
      { params: Promise.resolve({ id: partnerId }) },
    )
    expect(suspendResponse.status).toBe(200)

    const resumeResponse = await resumeFederationPartner(
      new Request(`http://localhost/api/v8/federation/partners/${partnerId}/resume`, {
        method: 'POST',
        headers: scopeHeaders,
        body: JSON.stringify({ organizationId: 'org-wp11', role: 'admin' }),
      }),
      { params: Promise.resolve({ id: partnerId }) },
    )
    expect(resumeResponse.status).toBe(200)

    const revokeResponse = await revokeFederationPartner(
      new Request(`http://localhost/api/v8/federation/partners/${partnerId}/revoke`, {
        method: 'POST',
        headers: scopeHeaders,
        body: JSON.stringify({ organizationId: 'org-wp11', role: 'admin' }),
      }),
      { params: Promise.resolve({ id: partnerId }) },
    )
    expect(revokeResponse.status).toBe(200)

    const fetchResponse = await getFederationPartner(
      new Request(`http://localhost/api/v8/federation/partners/${partnerId}?orgId=org-wp11&role=admin`, {
        headers: scopeHeaders,
      }),
      { params: Promise.resolve({ id: partnerId }) },
    )
    expect(fetchResponse.status).toBe(200)

    const listResponse = await listFederationPartners(new Request('http://localhost/api/v8/federation/partners?orgId=org-wp11&role=admin', { headers: scopeHeaders }))
    expect(listResponse.status).toBe(200)
    const listBody = (await listResponse.json()) as { partners: Array<{ id: string; status: string }> }
    expect(listBody.partners.some((partner) => partner.id === partnerId)).toBe(true)
  })
})
