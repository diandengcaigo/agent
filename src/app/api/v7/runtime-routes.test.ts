import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const dbMocks = vi.hoisted(() => ({
  insert: vi.fn(),
  values: vi.fn(),
  returning: vi.fn(),
  update: vi.fn(),
  set: vi.fn(),
  updateWhere: vi.fn(),
  updateReturning: vi.fn(),
  delete: vi.fn(),
  deleteWhere: vi.fn(),
  deleteReturning: vi.fn(),
  findFirst: vi.fn(),
  findMany: vi.fn(),
}))

vi.mock('@/db/client', () => ({
  db: {
    insert: dbMocks.insert,
    update: dbMocks.update,
    delete: dbMocks.delete,
    query: {
      protocolHubConnections: {
        findFirst: dbMocks.findFirst,
        findMany: dbMocks.findMany,
      },
      trustDomains: {
        findFirst: dbMocks.findFirst,
        findMany: dbMocks.findMany,
      },
      federatedMeshRoutes: {
        findFirst: dbMocks.findFirst,
        findMany: dbMocks.findMany,
      },
      settlementRecords: {
        findFirst: dbMocks.findFirst,
        findMany: dbMocks.findMany,
      },
      notificationEvents: {
        findMany: dbMocks.findMany,
      },
      auditEvents: {
        findMany: dbMocks.findMany,
      },
      trustContracts: {
        findMany: dbMocks.findMany,
      },
      trustedMarketplaceEntries: {
        findMany: dbMocks.findMany,
      },
      sovereignDataPolicies: {
        findMany: dbMocks.findMany,
      },
      multiClusterSites: {
        findMany: dbMocks.findMany,
      },
      protocolLabExperiments: {
        findMany: dbMocks.findMany,
      },
    },
  },
  schema: {
    protocolHubConnections: {},
    trustDomains: {},
    federatedMeshRoutes: {},
    settlementRecords: {},
    notificationEvents: {},
    auditEvents: {},
    trustContracts: {},
    trustedMarketplaceEntries: {},
    sovereignDataPolicies: {},
    multiClusterSites: {},
    protocolLabExperiments: {},
  },
}))

vi.mock('@/server/ids', () => ({
  newId: vi.fn((prefix: string) => `${prefix}_test`),
}))

import { POST as createFederatedMesh } from './federated-mesh/route'
import { GET as getGlobalEventFabric } from './global-event-fabric/route'
import { GET as getAutoRouter } from './auto-router/route'
import { GET as getProtocolLab } from './protocol-lab/route'
import { GET as getTrustContract } from './trust-contract/route'
import { GET as getTrustedMarketplace } from './trusted-marketplace/route'
import { GET as getSovereignData } from './sovereign-data/route'
import { GET as getMultiCluster } from './multi-cluster/route'
import { POST as createProtocolHub } from './protocol-hub/route'
import { POST as createSettlement } from './settlement/route'
import { POST as createTrustDomain } from './trust-domains/route'

function makeRequest(path: string, body: unknown) {
  return new Request(`http://localhost${path}`, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

function makeGetRequest(path: string) {
  return new Request(`http://localhost${path}`) as unknown as NextRequest
}

function makePatchRequest(path: string, body: unknown) {
  return new Request(`http://localhost${path}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

function makeDeleteRequest(path: string) {
  return new Request(`http://localhost${path}`, {
    method: 'DELETE',
  }) as unknown as NextRequest
}

beforeEach(() => {
  vi.resetAllMocks()
  dbMocks.insert.mockReturnValue({ values: dbMocks.values })
  dbMocks.values.mockReturnValue({ returning: dbMocks.returning })
  dbMocks.update.mockReturnValue({ set: dbMocks.set })
  dbMocks.set.mockReturnValue({ where: dbMocks.updateWhere })
  dbMocks.updateWhere.mockReturnValue({ returning: dbMocks.updateReturning })
  dbMocks.delete.mockReturnValue({ where: dbMocks.deleteWhere })
  dbMocks.deleteWhere.mockReturnValue({ returning: dbMocks.deleteReturning })
})

describe('/api/v7 runtime routes', () => {
  it('creates protocol hub connections', async () => {
    dbMocks.returning.mockResolvedValueOnce([{ id: 'phc_test' }])

    const response = await createProtocolHub(
      makeRequest('/api/v7/protocol-hub', {
        protocolType: 'a2a',
        peerName: 'Partner Mesh',
        endpointUrl: 'https://partner.example.com/a2a',
        requestedVersion: '1.0.0',
      }),
    )

    expect(response.status).toBe(201)
    expect((await response.json()).connection.id).toBe('phc_test')
  })

  it('summarizes protocol hub list responses', async () => {
    dbMocks.findMany.mockResolvedValueOnce([{ status: 'planned' }, { status: 'planned' }, { status: 'ready' }])

    const { GET } = await import('./protocol-hub/route')
    const response = await GET(makeGetRequest('/api/v7/protocol-hub'))
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.summary).toEqual({
      total: 3,
      byStatus: {
        planned: 2,
        ready: 1,
      },
    })
  })

  it('rejects invalid trust domain payloads', async () => {
    const response = await createTrustDomain(
      makeRequest('/api/v7/trust-domains', {
        issuer: 'issuer-only',
      }),
    )

    expect(response.status).toBe(400)
  })

  it('creates trust domains', async () => {
    dbMocks.returning.mockResolvedValueOnce([{ id: 'tdm_test' }])

    const response = await createTrustDomain(
      makeRequest('/api/v7/trust-domains', {
        name: 'Partner Trust',
        issuer: 'agenthub',
        audience: 'partner',
        identitySubject: 'workload/partner-a',
        trustPolicy: '{"allow":["mesh"]}',
      }),
    )

    expect(response.status).toBe(201)
    expect((await response.json()).domain.id).toBe('tdm_test')
  })

  it('creates federated mesh routes', async () => {
    dbMocks.returning.mockResolvedValueOnce([{ id: 'fmr_test', delegationChain: '["tdm_a","tdm_b"]' }])

    const response = await createFederatedMesh(
      makeRequest('/api/v7/federated-mesh', {
        sourceDomainId: 'tdm_a',
        targetDomainId: 'tdm_b',
        delegationChain: ['tdm_a', 'tdm_b'],
        routingMode: 'primary',
        failoverStrategy: 'retry',
      }),
    )

    expect(response.status).toBe(201)
    expect((await response.json()).route.id).toBe('fmr_test')
  })

  it('creates settlement records', async () => {
    dbMocks.returning.mockResolvedValueOnce([{ id: 'smt_test' }])

    const response = await createSettlement(
      makeRequest('/api/v7/settlement', {
        partnerName: 'Partner Mesh',
        usageWindowStartAt: 1,
        usageWindowEndAt: 2,
        usageUnits: 42.5,
        amountMicros: 123456,
      }),
    )

    expect(response.status).toBe(201)
    expect((await response.json()).settlement.id).toBe('smt_test')
  })

  it('summarizes the global event fabric snapshot', async () => {
    dbMocks.findMany
      .mockResolvedValueOnce([
        {
          id: 'nev_1',
          project_id: null,
          event_type: 'broadcast',
          channel: 'slack',
          title: 'Browser Validation Broadcast',
          body: 'Global Event Fabric browser seed',
          status: 'sent',
          delivered_at: 123,
          created_at: 123,
        },
        {
          id: 'nev_2',
          project_id: null,
          event_type: 'broadcast',
          channel: 'email',
          title: 'Older Broadcast',
          body: null,
          status: 'queued',
          delivered_at: null,
          created_at: 122,
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'aev_1',
          projectId: null,
          entityType: 'project',
          entityId: 'browser-validation-fabric',
          action: 'replayed',
          actorId: 'ag_orchestrator',
          metadata: '{"source":"browser-validation","stream":"fabric"}',
          eventOrdinal: 456,
          createdAt: 456,
        },
      ])

    const response = await getGlobalEventFabric()
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.total).toBe(3)
    expect(body.streams).toHaveLength(2)
    expect(body.streams[0]).toMatchObject({
      name: 'Notifications',
      total: 2,
      latestSummary: 'broadcast · Browser Validation Broadcast',
    })
  })

  it('summarizes the trust contract snapshot', async () => {
    dbMocks.findMany
      .mockResolvedValueOnce([
        {
          id: 'tct_1',
          trustDomainId: 'tdm_1',
          policyName: 'Partner Mesh Contract',
          scope: 'mesh/delegation',
          policyJson: '{"allow":["delegation"]}',
          status: 'active',
          expiresAt: Date.now() + 86400000,
          manualOverrideBy: null,
          manualOverrideReason: null,
          conflictNote: null,
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: 'tct_2',
          trustDomainId: 'tdm_2',
          policyName: 'Target Trust Override',
          scope: 'execution/runtime',
          policyJson: '{"allow":["execute"]}',
          status: 'overridden',
          expiresAt: Date.now() + 2 * 86400000,
          manualOverrideBy: 'ag_orchestrator',
          manualOverrideReason: 'override',
          conflictNote: 'conflict',
          createdAt: 2,
          updatedAt: 2,
        },
      ])
      .mockResolvedValueOnce([
        { id: 'tdm_1', name: 'Source Trust', status: 'active' },
        { id: 'tdm_2', name: 'Target Trust', status: 'active' },
      ])

    const response = await getTrustContract()
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.total).toBe(2)
    expect(body.expiringSoon).toBe(2)
    expect(body.conflicts).toBe(1)
    expect(body.contracts[0]).toMatchObject({
      policyName: 'Partner Mesh Contract',
      trustDomainName: 'Source Trust',
    })
  })

  it('summarizes the trusted marketplace snapshot', async () => {
    dbMocks.findMany.mockResolvedValueOnce([
      {
        id: 'tmk_1',
        packageName: 'Browser Validation Connector Pack',
        publisher: 'Browser Validation Partner',
        version: '1.0.0',
        artifactDigest: 'sha256:browser-marketplace-signed',
        signatureStatus: 'signed',
        sbomStatus: 'ready',
        certificationStatus: 'certified',
        revocationStatus: 'active',
        provenanceRef: 'release-manifest/browser-validation',
        notes: 'Signed package',
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'tmk_2',
        packageName: 'Partner Adapter Draft',
        publisher: 'Browser Validation Partner',
        version: '0.9.0',
        artifactDigest: 'sha256:browser-marketplace-revoked',
        signatureStatus: 'unsigned',
        sbomStatus: 'pending',
        certificationStatus: 'review',
        revocationStatus: 'revoked',
        provenanceRef: 'provenance/browser-validation-draft',
        notes: 'Revoked draft',
        createdAt: 2,
        updatedAt: 2,
      },
    ])

    const response = await getTrustedMarketplace()
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.total).toBe(2)
    expect(body.signed).toBe(1)
    expect(body.certified).toBe(1)
    expect(body.revoked).toBe(1)
    expect(body.entries[0]).toMatchObject({
      packageName: 'Browser Validation Connector Pack',
      signatureStatus: 'signed',
    })
  })

  it('summarizes the sovereign data snapshot', async () => {
    dbMocks.findMany.mockResolvedValueOnce([
      {
        id: 'sdp_1',
        dataDomain: 'Artifacts',
        residencyRegion: 'ap-east-1',
        retentionDays: 30,
        deletionMode: 'approval-gated',
        lineageScope: 'project -> conversation -> artifact',
        exportAllowed: 0,
        encryptionProfile: 'AES-256-GCM + KMS envelope',
        status: 'active',
        notes: 'Primary artifact residency policy',
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'sdp_2',
        dataDomain: 'Attachments',
        residencyRegion: 'eu-west-1',
        retentionDays: 14,
        deletionMode: 'automatic',
        lineageScope: 'conversation -> attachment',
        exportAllowed: 0,
        encryptionProfile: 'AES-256-GCM + per-tenant key',
        status: 'active',
        notes: 'Attachment deletion policy',
        createdAt: 2,
        updatedAt: 2,
      },
    ])

    const response = await getSovereignData()
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.total).toBe(2)
    expect(body.residencyLocked).toBe(2)
    expect(body.deletionGated).toBe(1)
    expect(body.exportBlocked).toBe(2)
    expect(body.policies[0]).toMatchObject({
      dataDomain: 'Artifacts',
      residencyRegion: 'ap-east-1',
    })
  })

  it('summarizes the multi-cluster snapshot', async () => {
    dbMocks.findMany.mockResolvedValueOnce([
      {
        id: 'mcs_1',
        clusterName: 'Primary AP Cluster',
        region: 'ap-east-1',
        provider: 'cloudnativepg',
        namespacePrefix: 'agenthub-ap',
        placementMode: 'primary',
        workloadCount: 18,
        desiredReplicas: 3,
        currentReplicas: 3,
        driftStatus: 'synced',
        rollbackRevision: 'rev-2026-07-10-0012',
        status: 'ready',
        notes: 'Primary placement target',
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'mcs_2',
        clusterName: 'Secondary EU Cluster',
        region: 'eu-west-1',
        provider: 'cloudnativepg',
        namespacePrefix: 'agenthub-eu',
        placementMode: 'replica',
        workloadCount: 11,
        desiredReplicas: 2,
        currentReplicas: 1,
        driftStatus: 'drifted',
        rollbackRevision: 'rev-2026-07-09-0008',
        status: 'degraded',
        notes: 'Replica lag detected',
        createdAt: 2,
        updatedAt: 2,
      },
    ])

    const response = await getMultiCluster()
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.total).toBe(2)
    expect(body.ready).toBe(1)
    expect(body.drifted).toBe(1)
    expect(body.degraded).toBe(1)
    expect(body.sites[0]).toMatchObject({
      clusterName: 'Primary AP Cluster',
      placementMode: 'primary',
    })
  })

  it('summarizes the auto-router snapshot', async () => {
    dbMocks.findMany
      .mockResolvedValueOnce([
        {
          id: 'tdm_1',
          name: 'Browser Validation Source Trust',
          issuer: 'agenthub',
          audience: 'partner',
          identitySubject: 'workload/browser-validation',
          trustPolicy: '{"allow":["mesh"]}',
          status: 'active',
          rotatedAt: null,
          revokedAt: null,
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: 'tdm_2',
          name: 'Browser Validation Target Trust',
          issuer: 'agenthub',
          audience: 'partner',
          identitySubject: 'workload/browser-validation-target',
          trustPolicy: '{"allow":["mesh"]}',
          status: 'active',
          rotatedAt: null,
          revokedAt: null,
          createdAt: 2,
          updatedAt: 2,
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'fmr_1',
          sourceDomainId: 'tdm_1',
          targetDomainId: 'tdm_2',
          protocolHubConnectionId: null,
          delegationChain: '["policy-check","primary-route"]',
          routingMode: 'primary',
          failoverStrategy: 'retry',
          status: 'active',
          lastDecision: 'auto-routing engaged',
          lastError: null,
          replayCursor: 'cursor-2026-07-11-0001',
          createdAt: 3,
          updatedAt: 3,
        },
        {
          id: 'fmr_2',
          sourceDomainId: 'tdm_2',
          targetDomainId: 'tdm_1',
          protocolHubConnectionId: null,
          delegationChain: '["policy-check","manual-fallback"]',
          routingMode: 'manual',
          failoverStrategy: 'rollback',
          status: 'failed',
          lastDecision: 'manual override after evaluation',
          lastError: 'Evaluation confidence dropped below threshold',
          replayCursor: 'cursor-2026-07-11-0002',
          createdAt: 4,
          updatedAt: 4,
        },
      ])

    const response = await getAutoRouter()
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.total).toBe(2)
    expect(body.active).toBe(1)
    expect(body.manual).toBe(1)
    expect(body.failed).toBe(1)
    expect(body.routes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          pathLabel: 'Browser Validation Source Trust → Browser Validation Target Trust',
          isAutoEnabled: true,
        }),
        expect.objectContaining({
          pathLabel: 'Browser Validation Target Trust → Browser Validation Source Trust',
          isManualOverride: true,
          isFailed: true,
        }),
      ]),
    )
  })

  it('summarizes the protocol lab snapshot', async () => {
    dbMocks.findMany.mockResolvedValueOnce([
      {
        id: 'plx_1',
        experimentName: 'A2A handshake conformance',
        protocolFamily: 'A2A',
        vectorName: 'handshake-v1',
        sandboxScope: 'lab/internal',
        status: 'passed',
        conformanceScore: 96,
        lastRunAt: 3,
        notes: 'Validated version negotiation and compatibility response shape.',
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'plx_2',
        experimentName: 'MCP stream backpressure',
        protocolFamily: 'MCP',
        vectorName: 'stream-flow-v2',
        sandboxScope: 'lab/internal',
        status: 'running',
        conformanceScore: 84,
        lastRunAt: 4,
        notes: 'Focused on streaming tool responses and retry handling.',
        createdAt: 2,
        updatedAt: 2,
      },
    ])

    const response = await getProtocolLab()
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.total).toBe(2)
    expect(body.passed).toBe(1)
    expect(body.running).toBe(1)
    expect(body.blocked).toBe(0)
    expect(body.experiments).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          experimentName: 'A2A handshake conformance',
          statusLabel: 'verified',
        }),
        expect.objectContaining({
          experimentName: 'MCP stream backpressure',
          statusLabel: 'in-flight',
        }),
      ]),
    )
  })

  it('keeps explicit nulls and empty arrays on protocol hub patch', async () => {
    dbMocks.findFirst.mockResolvedValueOnce({
      id: 'phc_1',
      protocolType: 'a2a',
      peerName: 'Partner Mesh',
      endpointUrl: 'https://partner.example.com/a2a',
      requestedVersion: '1.0.0',
      negotiatedVersion: '1.0.0',
      status: 'planned',
      compatibilityNote: 'legacy',
      lastCheckedAt: 123,
    })
    dbMocks.updateReturning.mockResolvedValueOnce([
      {
        id: 'phc_1',
        negotiatedVersion: null,
        compatibilityNote: null,
      },
    ])

    const { PATCH } = await import('./protocol-hub/route')
    const response = await PATCH(
      makePatchRequest('/api/v7/protocol-hub?id=phc_1', {
        id: 'phc_1',
        negotiatedVersion: null,
        compatibilityNote: null,
      }),
    )

    expect(response.status).toBe(200)
    expect(dbMocks.updateWhere).toHaveBeenCalled()
    expect(dbMocks.set).toHaveBeenCalledWith(
      expect.objectContaining({
        negotiatedVersion: null,
        compatibilityNote: null,
      }),
    )
  })

  it('keeps an empty delegation chain on federated mesh patch', async () => {
    dbMocks.findFirst.mockResolvedValueOnce({
      id: 'fmr_1',
      sourceDomainId: 'tdm_a',
      targetDomainId: 'tdm_b',
      protocolHubConnectionId: null,
      delegationChain: '["tdm_a"]',
      routingMode: 'primary',
      failoverStrategy: 'retry',
      status: 'planned',
      lastDecision: null,
      lastError: null,
      replayCursor: null,
    })
    dbMocks.updateReturning.mockResolvedValueOnce([
      {
        id: 'fmr_1',
        delegationChain: '[]',
      },
    ])

    const { PATCH } = await import('./federated-mesh/route')
    const response = await PATCH(
      makePatchRequest('/api/v7/federated-mesh?id=fmr_1', {
        id: 'fmr_1',
        delegationChain: [],
      }),
    )

    expect(response.status).toBe(200)
    expect(dbMocks.set).toHaveBeenCalledWith(
      expect.objectContaining({
        delegationChain: '[]',
      }),
    )
  })

  it('can clear nullable settlement patch fields', async () => {
    dbMocks.findFirst.mockResolvedValueOnce({
      id: 'smt_1',
      meshRouteId: 'fmr_1',
      partnerName: 'Partner Mesh',
      usageWindowStartAt: 1,
      usageWindowEndAt: 2,
      usageUnits: 42.5,
      currency: 'USD',
      amountMicros: 123456,
      invoiceNumber: 'INV-1',
      evidenceRef: 'evidence-1',
      status: 'draft',
      disputedAt: null,
      settledAt: null,
    })
    dbMocks.updateReturning.mockResolvedValueOnce([
      {
        id: 'smt_1',
        invoiceNumber: null,
        evidenceRef: null,
      },
    ])

    const { PATCH } = await import('./settlement/route')
    const response = await PATCH(
      makePatchRequest('/api/v7/settlement?id=smt_1', {
        id: 'smt_1',
        invoiceNumber: null,
        evidenceRef: null,
      }),
    )

    expect(response.status).toBe(200)
    expect(dbMocks.set).toHaveBeenCalledWith(
      expect.objectContaining({
        invoiceNumber: null,
        evidenceRef: null,
      }),
    )
  })

  it.each([
    {
      label: 'protocol hub',
      modulePath: './protocol-hub/route',
      listPath: '/api/v7/protocol-hub',
      listRow: { status: 'planned' },
      missingId: 'phc_missing',
    },
    {
      label: 'trust domains',
      modulePath: './trust-domains/route',
      listPath: '/api/v7/trust-domains',
      listRow: { status: 'active' },
      missingId: 'tdm_missing',
    },
    {
      label: 'federated mesh',
      modulePath: './federated-mesh/route',
      listPath: '/api/v7/federated-mesh',
      listRow: { status: 'active', delegationChain: '[]' },
      missingId: 'fmr_missing',
    },
    {
      label: 'settlement',
      modulePath: './settlement/route',
      listPath: '/api/v7/settlement',
      listRow: { status: 'draft' },
      missingId: 'smt_missing',
    },
  ])('enforces runtime route contracts for $label', async ({ modulePath, listPath, listRow, missingId }) => {
    dbMocks.findMany.mockResolvedValueOnce([listRow])
    dbMocks.findFirst.mockResolvedValueOnce(null)
    dbMocks.findFirst.mockResolvedValueOnce(null)
    dbMocks.deleteReturning.mockResolvedValueOnce([])

    const { GET, PATCH, DELETE } = await import(modulePath)

    const listResponse = await GET(makeGetRequest(listPath))
    const listBody = await listResponse.json()
    expect(listResponse.status).toBe(200)
    expect(listBody.summary.total).toBe(1)
    expect(listBody.summary.byStatus[listRow.status]).toBe(1)

    const missingGetResponse = await GET(makeGetRequest(`${listPath}?id=${missingId}`))
    expect(missingGetResponse.status).toBe(404)

    const missingPatchResponse = await PATCH(makePatchRequest(listPath, {}))
    expect(missingPatchResponse.status).toBe(400)

    const missingRecordPatchResponse = await PATCH(
      makePatchRequest(listPath, {
        id: missingId,
      }),
    )
    expect(missingRecordPatchResponse.status).toBe(404)

    const missingDeleteResponse = await DELETE(makeDeleteRequest(listPath))
    expect(missingDeleteResponse.status).toBe(400)

    const missingRecordDeleteResponse = await DELETE(makeDeleteRequest(`${listPath}?id=${missingId}`))
    expect(missingRecordDeleteResponse.status).toBe(404)
  })
})
