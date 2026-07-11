import path from 'node:path'

import Database from 'better-sqlite3'

import { newId } from '@/server/ids'

const E2E_DATA_DIR = path.resolve(process.env.AGENTHUB_DATA_DIR ?? '.agenthub-data-e2e')
const SQLITE_PATH = path.join(E2E_DATA_DIR, 'agenthub.db')

type RuntimeSeedIds = {
  sourceTrustDomainId: string
  targetTrustDomainId: string
}

export function seedV7RuntimeSurface(): RuntimeSeedIds {
  const sqlite = new Database(SQLITE_PATH)
  try {
    const now = Date.now()
    const protocolNow = now
    const sourceTrustNow = now + 1
    const targetTrustNow = now + 2
    const routeNow = now + 3
    const settlementNow = now + 4
    const fabricNow = Date.parse('2099-01-01T00:00:00Z')
    const contractNow = now + 7
    const marketplaceNow = now + 8
    const sovereignNow = now + 9
    const protocolHubConnectionId = newId('phc')
    const sourceTrustDomainId = newId('tdm')
    const targetTrustDomainId = newId('tdm')
    const federatedMeshRouteId = newId('fmr')
    const notificationAlertId = newId('nev')
    const notificationBroadcastId = newId('nev')
    const auditEventId = newId('aev')
    const trustContractPrimaryId = newId('tct')
    const trustContractOverrideId = newId('tct')
    const marketplaceSignedId = newId('tmk')
    const marketplaceRevokedId = newId('tmk')
    const sovereignArtifactsId = newId('sdp')
    const sovereignAttachmentsId = newId('sdp')
    const protocolLabPassedId = newId('plx')
    const protocolLabRunningId = newId('plx')
    const autoRouterManualId = newId('fmr')
    const multiClusterPrimaryId = newId('mcs')
    const multiClusterReplicaId = newId('mcs')

    sqlite.prepare('DELETE FROM notification_events').run()
    sqlite.prepare('DELETE FROM audit_events').run()
    sqlite.prepare('DELETE FROM trust_contracts').run()
    sqlite.prepare('DELETE FROM trusted_marketplace_entries').run()
    sqlite.prepare('DELETE FROM sovereign_data_policies').run()
    sqlite.prepare('DELETE FROM protocol_lab_experiments').run()
    sqlite.prepare('DELETE FROM federated_mesh_routes').run()
    sqlite.prepare('DELETE FROM multi_cluster_sites').run()

    sqlite.prepare(
      `INSERT INTO protocol_hub_connections (
        id, protocol_type, peer_name, endpoint_url, requested_version,
        negotiated_version, status, compatibility_note, last_checked_at,
        created_at, updated_at
      ) VALUES (
        @id, @protocolType, @peerName, @endpointUrl, @requestedVersion,
        @negotiatedVersion, @status, @compatibilityNote, @lastCheckedAt,
        @createdAt, @updatedAt
      )`,
    ).run({
      id: protocolHubConnectionId,
      protocolType: 'a2a',
      peerName: 'Browser Validation Partner',
      endpointUrl: 'https://browser-validation.example.com/a2a',
      requestedVersion: '1.0.0',
      negotiatedVersion: '1.0.0',
      status: 'ready',
      compatibilityNote: 'browser validation seed',
      lastCheckedAt: null,
      createdAt: protocolNow,
      updatedAt: protocolNow,
    })

    sqlite.prepare(
      `INSERT INTO trust_domains (
        id, name, issuer, audience, identity_subject, trust_policy, status,
        rotated_at, revoked_at, created_at, updated_at
      ) VALUES (
        @id, @name, @issuer, @audience, @identitySubject, @trustPolicy, @status,
        @rotatedAt, @revokedAt, @createdAt, @updatedAt
      )`,
    ).run({
      id: sourceTrustDomainId,
      name: 'Browser Validation Source Trust',
      issuer: 'agenthub',
      audience: 'partner',
      identitySubject: 'workload/browser-validation',
      trustPolicy: '{"allow":["mesh"]}',
      status: 'active',
      rotatedAt: null,
      revokedAt: null,
      createdAt: sourceTrustNow,
      updatedAt: sourceTrustNow,
    })

    sqlite.prepare(
      `INSERT INTO trust_domains (
        id, name, issuer, audience, identity_subject, trust_policy, status,
        rotated_at, revoked_at, created_at, updated_at
      ) VALUES (
        @id, @name, @issuer, @audience, @identitySubject, @trustPolicy, @status,
        @rotatedAt, @revokedAt, @createdAt, @updatedAt
      )`,
    ).run({
      id: targetTrustDomainId,
      name: 'Browser Validation Target Trust',
      issuer: 'agenthub',
      audience: 'partner',
      identitySubject: 'workload/browser-validation-target',
      trustPolicy: '{"allow":["mesh"]}',
      status: 'active',
      rotatedAt: null,
      revokedAt: null,
      createdAt: targetTrustNow,
      updatedAt: targetTrustNow,
    })

    sqlite.prepare(
      `INSERT INTO federated_mesh_routes (
        id, source_domain_id, target_domain_id, protocol_hub_connection_id,
        delegation_chain, routing_mode, failover_strategy, status, last_decision,
        last_error, replay_cursor, created_at, updated_at
      ) VALUES (
        @id, @sourceDomainId, @targetDomainId, @protocolHubConnectionId,
        @delegationChain, @routingMode, @failoverStrategy, @status, @lastDecision,
        @lastError, @replayCursor, @createdAt, @updatedAt
      )`,
    ).run({
      id: federatedMeshRouteId,
      sourceDomainId: sourceTrustDomainId,
      targetDomainId: targetTrustDomainId,
      protocolHubConnectionId,
      delegationChain: JSON.stringify([sourceTrustDomainId, targetTrustDomainId]),
      routingMode: 'primary',
      failoverStrategy: 'retry',
      status: 'active',
      lastDecision: 'browser validation route established',
      lastError: null,
      replayCursor: null,
      createdAt: routeNow,
      updatedAt: routeNow,
    })

    sqlite.prepare(
      `INSERT INTO federated_mesh_routes (
        id, source_domain_id, target_domain_id, protocol_hub_connection_id,
        delegation_chain, routing_mode, failover_strategy, status, last_decision,
        last_error, replay_cursor, created_at, updated_at
      ) VALUES (
        @id, @sourceDomainId, @targetDomainId, @protocolHubConnectionId,
        @delegationChain, @routingMode, @failoverStrategy, @status, @lastDecision,
        @lastError, @replayCursor, @createdAt, @updatedAt
      )`,
    ).run({
      id: autoRouterManualId,
      sourceDomainId: targetTrustDomainId,
      targetDomainId: sourceTrustDomainId,
      protocolHubConnectionId: null,
      delegationChain: JSON.stringify(['policy-check', 'manual-fallback']),
      routingMode: 'manual',
      failoverStrategy: 'rollback',
      status: 'failed',
      lastDecision: 'manual override after evaluation',
      lastError: 'Evaluation confidence dropped below threshold',
      replayCursor: 'cursor-2026-07-11-0002',
      createdAt: routeNow + 1,
      updatedAt: routeNow + 1,
    })

    sqlite.prepare(
      `INSERT INTO protocol_lab_experiments (
        id, experiment_name, protocol_family, vector_name, sandbox_scope,
        status, conformance_score, last_run_at, notes, created_at, updated_at
      ) VALUES (
        @id, @experimentName, @protocolFamily, @vectorName, @sandboxScope,
        @status, @conformanceScore, @lastRunAt, @notes, @createdAt, @updatedAt
      )`,
    ).run({
      id: protocolLabPassedId,
      experimentName: 'A2A handshake conformance',
      protocolFamily: 'A2A',
      vectorName: 'handshake-v1',
      sandboxScope: 'lab/internal',
      status: 'passed',
      conformanceScore: 96,
      lastRunAt: protocolNow + 1,
      notes: 'Validated version negotiation and compatibility response shape.',
      createdAt: protocolNow + 1,
      updatedAt: protocolNow + 1,
    })

    sqlite.prepare(
      `INSERT INTO protocol_lab_experiments (
        id, experiment_name, protocol_family, vector_name, sandbox_scope,
        status, conformance_score, last_run_at, notes, created_at, updated_at
      ) VALUES (
        @id, @experimentName, @protocolFamily, @vectorName, @sandboxScope,
        @status, @conformanceScore, @lastRunAt, @notes, @createdAt, @updatedAt
      )`,
    ).run({
      id: protocolLabRunningId,
      experimentName: 'MCP stream backpressure',
      protocolFamily: 'MCP',
      vectorName: 'stream-flow-v2',
      sandboxScope: 'lab/internal',
      status: 'running',
      conformanceScore: 84,
      lastRunAt: protocolNow + 2,
      notes: 'Focused on streaming tool responses and retry handling.',
      createdAt: protocolNow + 2,
      updatedAt: protocolNow + 2,
    })

    sqlite.prepare(
      `INSERT INTO settlement_records (
        id, mesh_route_id, partner_name, usage_window_start_at, usage_window_end_at,
        usage_units, currency, amount_micros, invoice_number, evidence_ref, status,
        disputed_at, settled_at, created_at, updated_at
      ) VALUES (
        @id, @meshRouteId, @partnerName, @usageWindowStartAt, @usageWindowEndAt,
        @usageUnits, @currency, @amountMicros, @invoiceNumber, @evidenceRef, @status,
        @disputedAt, @settledAt, @createdAt, @updatedAt
      )`,
    ).run({
      id: newId('smt'),
      meshRouteId: federatedMeshRouteId,
      partnerName: 'Browser Validation Partner',
      usageWindowStartAt: 1,
      usageWindowEndAt: 2,
      usageUnits: 3.5,
      currency: 'USD',
      amountMicros: 123456,
      invoiceNumber: null,
      evidenceRef: 'browser-validation-evidence',
      status: 'issued',
      disputedAt: null,
      settledAt: null,
      createdAt: settlementNow,
      updatedAt: settlementNow,
    })

    sqlite.prepare(
      `INSERT INTO trust_contracts (
        id, trust_domain_id, policy_name, scope, policy_json, status, expires_at,
        manual_override_by, manual_override_reason, conflict_note, created_at, updated_at
      ) VALUES (
        @id, @trustDomainId, @policyName, @scope, @policyJson, @status, @expiresAt,
        @manualOverrideBy, @manualOverrideReason, @conflictNote, @createdAt, @updatedAt
      )`,
    ).run({
      id: trustContractPrimaryId,
      trustDomainId: sourceTrustDomainId,
      policyName: 'Partner Mesh Contract',
      scope: 'mesh/delegation',
      policyJson: JSON.stringify({
        allow: ['delegation', 'replay'],
        deny: ['bulk-export'],
      }),
      status: 'active',
      expiresAt: contractNow + 7 * 86400000,
      manualOverrideBy: null,
      manualOverrideReason: null,
      conflictNote: null,
      createdAt: contractNow,
      updatedAt: contractNow,
    })

    sqlite.prepare(
      `INSERT INTO trust_contracts (
        id, trust_domain_id, policy_name, scope, policy_json, status, expires_at,
        manual_override_by, manual_override_reason, conflict_note, created_at, updated_at
      ) VALUES (
        @id, @trustDomainId, @policyName, @scope, @policyJson, @status, @expiresAt,
        @manualOverrideBy, @manualOverrideReason, @conflictNote, @createdAt, @updatedAt
      )`,
    ).run({
      id: trustContractOverrideId,
      trustDomainId: targetTrustDomainId,
      policyName: 'Target Trust Override',
      scope: 'execution/runtime',
      policyJson: JSON.stringify({
        allow: ['execute'],
        require: ['attestation'],
      }),
      status: 'overridden',
      expiresAt: contractNow + 2 * 86400000,
      manualOverrideBy: 'ag_orchestrator',
      manualOverrideReason: 'Browser validation override',
      conflictNote: 'Scope overlaps with partner mesh contract',
      createdAt: contractNow + 1,
      updatedAt: contractNow + 1,
    })

    sqlite.prepare(
      `INSERT INTO trusted_marketplace_entries (
        id, package_name, publisher, version, artifact_digest, signature_status,
        sbom_status, certification_status, revocation_status, provenance_ref, notes,
        created_at, updated_at
      ) VALUES (
        @id, @packageName, @publisher, @version, @artifactDigest, @signatureStatus,
        @sbomStatus, @certificationStatus, @revocationStatus, @provenanceRef, @notes,
        @createdAt, @updatedAt
      )`,
    ).run({
      id: marketplaceSignedId,
      packageName: 'Browser Validation Connector Pack',
      publisher: 'Browser Validation Partner',
      version: '1.0.0',
      artifactDigest: 'sha256:browser-marketplace-signed',
      signatureStatus: 'signed',
      sbomStatus: 'ready',
      certificationStatus: 'certified',
      revocationStatus: 'active',
      provenanceRef: 'release-manifest/browser-validation',
      notes: 'Signed package with SBOM and certification evidence attached.',
      createdAt: marketplaceNow,
      updatedAt: marketplaceNow,
    })

    sqlite.prepare(
      `INSERT INTO trusted_marketplace_entries (
        id, package_name, publisher, version, artifact_digest, signature_status,
        sbom_status, certification_status, revocation_status, provenance_ref, notes,
        created_at, updated_at
      ) VALUES (
        @id, @packageName, @publisher, @version, @artifactDigest, @signatureStatus,
        @sbomStatus, @certificationStatus, @revocationStatus, @provenanceRef, @notes,
        @createdAt, @updatedAt
      )`,
    ).run({
      id: marketplaceRevokedId,
      packageName: 'Partner Adapter Draft',
      publisher: 'Browser Validation Partner',
      version: '0.9.0',
      artifactDigest: 'sha256:browser-marketplace-revoked',
      signatureStatus: 'unsigned',
      sbomStatus: 'pending',
      certificationStatus: 'review',
      revocationStatus: 'revoked',
      provenanceRef: 'provenance/browser-validation-draft',
      notes: 'Revoked after signature rotation and certification review.',
      createdAt: marketplaceNow + 1,
      updatedAt: marketplaceNow + 1,
    })

    sqlite.prepare(
      `INSERT INTO sovereign_data_policies (
        id, data_domain, residency_region, retention_days, deletion_mode,
        lineage_scope, export_allowed, encryption_profile, status, notes,
        created_at, updated_at
      ) VALUES (
        @id, @dataDomain, @residencyRegion, @retentionDays, @deletionMode,
        @lineageScope, @exportAllowed, @encryptionProfile, @status, @notes,
        @createdAt, @updatedAt
      )`,
    ).run({
      id: sovereignArtifactsId,
      dataDomain: 'Artifacts',
      residencyRegion: 'ap-east-1',
      retentionDays: 30,
      deletionMode: 'approval-gated',
      lineageScope: 'project -> conversation -> artifact',
      exportAllowed: 0,
      encryptionProfile: 'AES-256-GCM + KMS envelope',
      status: 'active',
      notes: 'Primary artifact residency policy for browser validation.',
      createdAt: sovereignNow,
      updatedAt: sovereignNow,
    })

    sqlite.prepare(
      `INSERT INTO sovereign_data_policies (
        id, data_domain, residency_region, retention_days, deletion_mode,
        lineage_scope, export_allowed, encryption_profile, status, notes,
        created_at, updated_at
      ) VALUES (
        @id, @dataDomain, @residencyRegion, @retentionDays, @deletionMode,
        @lineageScope, @exportAllowed, @encryptionProfile, @status, @notes,
        @createdAt, @updatedAt
      )`,
    ).run({
      id: sovereignAttachmentsId,
      dataDomain: 'Attachments',
      residencyRegion: 'eu-west-1',
      retentionDays: 14,
      deletionMode: 'automatic',
      lineageScope: 'conversation -> attachment',
      exportAllowed: 0,
      encryptionProfile: 'AES-256-GCM + per-tenant key',
      status: 'active',
      notes: 'Attachment deletion policy for browser validation.',
      createdAt: sovereignNow + 1,
      updatedAt: sovereignNow + 1,
    })

    sqlite.prepare(
      `INSERT INTO multi_cluster_sites (
        id, cluster_name, region, provider, namespace_prefix, placement_mode,
        workload_count, desired_replicas, current_replicas, drift_status,
        rollback_revision, status, notes, created_at, updated_at
      ) VALUES (
        @id, @clusterName, @region, @provider, @namespacePrefix, @placementMode,
        @workloadCount, @desiredReplicas, @currentReplicas, @driftStatus,
        @rollbackRevision, @status, @notes, @createdAt, @updatedAt
      )`,
    ).run({
      id: multiClusterPrimaryId,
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
      notes: 'Primary placement target for the AP tenant cohort.',
      createdAt: sovereignNow + 2,
      updatedAt: sovereignNow + 2,
    })

    sqlite.prepare(
      `INSERT INTO multi_cluster_sites (
        id, cluster_name, region, provider, namespace_prefix, placement_mode,
        workload_count, desired_replicas, current_replicas, drift_status,
        rollback_revision, status, notes, created_at, updated_at
      ) VALUES (
        @id, @clusterName, @region, @provider, @namespacePrefix, @placementMode,
        @workloadCount, @desiredReplicas, @currentReplicas, @driftStatus,
        @rollbackRevision, @status, @notes, @createdAt, @updatedAt
      )`,
    ).run({
      id: multiClusterReplicaId,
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
      notes: 'Replica lag detected; rollback revision pinned for rehearsal.',
      createdAt: sovereignNow + 3,
      updatedAt: sovereignNow + 3,
    })

    sqlite.prepare(
      `INSERT INTO notification_events (
        id, project_id, event_type, channel, title, body, status, delivered_at, created_at
      ) VALUES (
        @id, @projectId, @eventType, @channel, @title, @body, @status, @deliveredAt, @createdAt
      )`,
    ).run({
      id: notificationAlertId,
      projectId: null,
      eventType: 'broadcast',
      channel: 'email',
      title: 'Browser Validation Alert',
      body: 'Global Event Fabric browser seed alert',
      status: 'sent',
      deliveredAt: fabricNow + 1,
      createdAt: fabricNow + 1,
    })

    sqlite.prepare(
      `INSERT INTO notification_events (
        id, project_id, event_type, channel, title, body, status, delivered_at, created_at
      ) VALUES (
        @id, @projectId, @eventType, @channel, @title, @body, @status, @deliveredAt, @createdAt
      )`,
    ).run({
      id: notificationBroadcastId,
      projectId: null,
      eventType: 'broadcast',
      channel: 'slack',
      title: 'Browser Validation Broadcast',
      body: 'Global Event Fabric browser seed broadcast',
      status: 'sent',
      deliveredAt: fabricNow + 2,
      createdAt: fabricNow + 2,
    })

    sqlite.prepare(
      `INSERT INTO audit_events (
        id, project_id, entity_type, entity_id, action, actor_id, metadata, event_ordinal, created_at
      ) VALUES (
        @id, @projectId, @entityType, @entityId, @action, @actorId, @metadata, @eventOrdinal, @createdAt
      )`,
    ).run({
      id: auditEventId,
      projectId: null,
      entityType: 'project',
      entityId: 'browser-validation-fabric',
      action: 'replayed',
      actorId: 'ag_orchestrator',
      metadata: JSON.stringify({
        source: 'browser-validation',
        stream: 'fabric',
      }),
      eventOrdinal: fabricNow + 3,
      createdAt: fabricNow + 3,
    })

    return { sourceTrustDomainId, targetTrustDomainId }
  } finally {
    sqlite.close()
  }
}
