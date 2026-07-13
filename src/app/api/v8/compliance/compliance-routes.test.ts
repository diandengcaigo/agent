import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { resetV8FeatureFlags } from '@/config/v8-features'

import { GET as getPolicyPacks } from './policy-packs/route'
import { POST as postRun } from './runs/route'
import { GET as getRun } from './runs/[id]/route'
import { GET as getFindings } from './runs/[id]/findings/route'
import { GET as getLineage } from './runs/[id]/lineage/route'
import { GET as getPackage } from './runs/[id]/package/route'
import { POST as replayRun } from './runs/[id]/replay/route'

import { resetComplianceRuns } from '@/server/v8/compliance'

describe('continuous compliance api routes', () => {
  beforeEach(() => {
    process.env.AGENTHUB_V8_FEATURES =
      'complianceEnabled=true,complianceReplay=true,complianceEvidencePackage=true,compliancePolicyAuthoring=false'
    process.env.AGENTHUB_COMPLIANCE_WORKSPACE_CLEAN = 'true'
    process.env.AGENTHUB_COMPLIANCE_DIFF_CHECK_PASS = 'true'
    resetV8FeatureFlags()
    resetComplianceRuns()
  })

  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_COMPLIANCE_WORKSPACE_CLEAN
    delete process.env.AGENTHUB_COMPLIANCE_DIFF_CHECK_PASS
    resetV8FeatureFlags()
    resetComplianceRuns()
  })

  it('lists policy packs and creates a compliance run', async () => {
    const packsResponse = await getPolicyPacks()
    expect(packsResponse.status).toBe(200)

    const packsBody = (await packsResponse.json()) as { policyPacks: Array<{ id: string }> }
    expect(packsBody.policyPacks[0]?.id).toBe('release-readiness')

    const runResponse = await postRun(
      new Request('http://localhost/api/v8/compliance/runs', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-org-id': 'org-api', 'x-org-role': 'admin' },
        body: JSON.stringify({ organizationId: 'org-api', policyPackId: 'release-readiness', createdBy: 'local-user' }),
      }),
    )
    expect(runResponse.status).toBe(201)

    const runBody = (await runResponse.json()) as { run: { id: string; organizationId: string } }
    expect(runBody.run.organizationId).toBe('org-api')

    const detailResponse = await getRun(
      new Request('http://localhost/api/v8/compliance/runs/' + runBody.run.id, {
        headers: { 'x-org-id': 'org-api' },
      }),
      { params: Promise.resolve({ id: runBody.run.id }) },
    )
    expect(detailResponse.status).toBe(200)

    const findingsResponse = await getFindings(
      new Request('http://localhost/api/v8/compliance/runs/' + runBody.run.id + '/findings', {
        headers: { 'x-org-id': 'org-api' },
      }),
      { params: Promise.resolve({ id: runBody.run.id }) },
    )
    expect(findingsResponse.status).toBe(200)

    const lineageResponse = await getLineage(
      new Request('http://localhost/api/v8/compliance/runs/' + runBody.run.id + '/lineage', {
        headers: { 'x-org-id': 'org-api' },
      }),
      { params: Promise.resolve({ id: runBody.run.id }) },
    )
    expect(lineageResponse.status).toBe(200)

    const packageResponse = await getPackage(
      new Request('http://localhost/api/v8/compliance/runs/' + runBody.run.id + '/package', {
        headers: { 'x-org-id': 'org-api' },
      }),
      { params: Promise.resolve({ id: runBody.run.id }) },
    )
    expect(packageResponse.status).toBe(200)
    expect(packageResponse.headers.get('content-disposition')).toContain(runBody.run.id)

    const replayResponse = await replayRun(
      new Request('http://localhost/api/v8/compliance/runs/' + runBody.run.id + '/replay', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-org-id': 'org-api', 'x-org-role': 'admin' },
        body: JSON.stringify({ createdBy: 'local-user' }),
      }),
      { params: Promise.resolve({ id: runBody.run.id }) },
    )
    expect(replayResponse.status).toBe(201)
  })

  it('keeps compliance runs org-scoped', async () => {
    const runResponse = await postRun(
      new Request('http://localhost/api/v8/compliance/runs', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-org-id': 'org-isolated', 'x-org-role': 'admin' },
        body: JSON.stringify({ organizationId: 'org-isolated', policyPackId: 'release-readiness' }),
      }),
    )
    const runBody = (await runResponse.json()) as { run: { id: string } }

    const otherOrgResponse = await getRun(
      new Request('http://localhost/api/v8/compliance/runs/' + runBody.run.id, {
        headers: { 'x-org-id': 'org-other' },
      }),
      { params: Promise.resolve({ id: runBody.run.id }) },
    )
    expect(otherOrgResponse.status).toBe(404)
  })
})
