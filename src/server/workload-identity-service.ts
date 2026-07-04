import { and, eq, isNull } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { WorkloadIdentityEnvelopeRow } from '@/db/schema'
import {
  createSignedWorkloadIdentityEnvelope,
  type CreateWorkloadIdentityEnvelopeInput,
  type SignedWorkloadIdentityEnvelope,
  type WorkloadIdentityClaims,
  type WorkloadIdentityVerificationReason,
  verifySignedWorkloadIdentityEnvelope,
} from '@/server/security'

export class WorkloadIdentityServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'WORKLOAD_IDENTITY_PROJECT_NOT_FOUND'
      | 'WORKLOAD_IDENTITY_INVALID_INPUT'
      | 'WORKLOAD_IDENTITY_INVALID_SIGNATURE'
      | 'WORKLOAD_IDENTITY_EXPIRED'
      | 'WORKLOAD_IDENTITY_REPLAY'
      | 'WORKLOAD_IDENTITY_REVOKED'
      | 'WORKLOAD_IDENTITY_MISMATCH'
      | 'WORKLOAD_IDENTITY_NOT_FOUND',
  ) {
    super(message)
    this.name = 'WorkloadIdentityServiceError'
  }
}

export interface WorkloadIdentityEnvelopeSummary {
  id: string
  projectId: string
  subject: string
  audience: string
  scope: string[]
  issuedAt: number
  expiresAt: number
  consumedAt: number | null
  revokedAt: number | null
  keyId: string
  createdAt: number
  updatedAt: number
}

export interface IssueWorkloadIdentityEnvelopeInput
  extends Omit<CreateWorkloadIdentityEnvelopeInput, 'audience'> {
  audience?: string
}

export interface VerifyWorkloadIdentityEnvelopeInput {
  projectId: string
  audience: string
  envelope: SignedWorkloadIdentityEnvelope
  expectedSubject?: string
  expectedIssuer?: string
  now?: number
}

export async function issueWorkloadIdentityEnvelope(
  input: IssueWorkloadIdentityEnvelopeInput,
): Promise<{ envelope: SignedWorkloadIdentityEnvelope; record: WorkloadIdentityEnvelopeSummary }> {
  const normalizedProjectId = normalizeProjectId(input.projectId)
  const normalizedAudience = normalizeRequiredText(input.audience ?? `project:${normalizedProjectId}`, 'audience')
  const now = input.now ?? Date.now()
  const project = await db.query.projects.findFirst({
    where: eq(schema.projects.id, normalizedProjectId),
  })
  if (!project) {
    throw new WorkloadIdentityServiceError(
      `Project not found: ${normalizedProjectId}`,
      'WORKLOAD_IDENTITY_PROJECT_NOT_FOUND',
    )
  }

  const envelope = createSignedWorkloadIdentityEnvelope({
    projectId: normalizedProjectId,
    subject: input.subject,
    audience: normalizedAudience,
    scope: input.scope,
    ttlMs: input.ttlMs,
    issuer: input.issuer,
    actorType: input.actorType,
    actorId: input.actorId,
    conversationId: input.conversationId,
    runId: input.runId,
    now,
  })

  const record = db.transaction((tx) => {
    tx
      .insert(schema.workloadIdentityEnvelopes)
      .values({
        id: envelope.claims.jti,
        projectId: normalizedProjectId,
        subject: envelope.claims.subject,
        audience: envelope.claims.audience,
        scope: envelope.claims.scope,
        claims: envelope.claims as unknown as Record<string, unknown>,
        signature: envelope.signature,
        keyId: envelope.keyId,
        issuedAt: envelope.claims.issuedAt,
        expiresAt: envelope.claims.expiresAt,
        consumedAt: null,
        revokedAt: null,
        version: 1,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    const created = tx
      .select()
      .from(schema.workloadIdentityEnvelopes)
      .where(eq(schema.workloadIdentityEnvelopes.id, envelope.claims.jti))
      .get()
    if (!created) {
      throw new WorkloadIdentityServiceError(
        'Workload identity envelope insert returned no row',
        'WORKLOAD_IDENTITY_INVALID_INPUT',
      )
    }
    return toEnvelopeSummary(created)
  })

  return { envelope, record }
}

export async function verifyWorkloadIdentityEnvelope(
  input: VerifyWorkloadIdentityEnvelopeInput,
): Promise<WorkloadIdentityEnvelopeSummary> {
  const normalizedProjectId = normalizeProjectId(input.projectId)
  const normalizedAudience = normalizeRequiredText(input.audience, 'audience')
  const now = input.now ?? Date.now()
  const verification = verifySignedWorkloadIdentityEnvelope(input.envelope, {
    expectedProjectId: normalizedProjectId,
    expectedAudience: normalizedAudience,
    expectedSubject: input.expectedSubject,
    expectedIssuer: input.expectedIssuer,
    now,
  })

  if (!verification.ok) {
    throw toVerificationError(verification.reason)
  }

  const record = db.transaction((tx) => {
    const current = tx
      .select()
      .from(schema.workloadIdentityEnvelopes)
      .where(eq(schema.workloadIdentityEnvelopes.id, verification.claims.jti))
      .get()
    if (!current) {
      throw new WorkloadIdentityServiceError(
        'Workload identity envelope not found',
        'WORKLOAD_IDENTITY_NOT_FOUND',
      )
    }
    if (current.projectId !== normalizedProjectId || current.audience !== normalizedAudience) {
      throw new WorkloadIdentityServiceError(
        'Workload identity envelope scope mismatch',
        'WORKLOAD_IDENTITY_MISMATCH',
      )
    }
    if (current.revokedAt != null) {
      throw new WorkloadIdentityServiceError(
        'Workload identity envelope has been revoked',
        'WORKLOAD_IDENTITY_REVOKED',
      )
    }
    if (current.consumedAt != null) {
      throw new WorkloadIdentityServiceError(
        'Workload identity envelope replay detected',
        'WORKLOAD_IDENTITY_REPLAY',
      )
    }
    if (current.expiresAt <= now) {
      throw new WorkloadIdentityServiceError(
        'Workload identity envelope expired',
        'WORKLOAD_IDENTITY_EXPIRED',
      )
    }
    if (
      serializeClaims(current.claims as unknown as WorkloadIdentityClaims) !==
        serializeClaims(verification.claims) ||
      current.signature !== input.envelope.signature
    ) {
      throw new WorkloadIdentityServiceError(
        'Workload identity envelope payload mismatch',
        'WORKLOAD_IDENTITY_INVALID_SIGNATURE',
      )
    }

    const consumed = tx
      .update(schema.workloadIdentityEnvelopes)
      .set({ consumedAt: now, updatedAt: now })
      .where(
        and(
          eq(schema.workloadIdentityEnvelopes.id, current.id),
          isNull(schema.workloadIdentityEnvelopes.consumedAt),
          isNull(schema.workloadIdentityEnvelopes.revokedAt),
        ),
      )
      .run()
    if (consumed.changes === 0) {
      throw new WorkloadIdentityServiceError(
        'Workload identity envelope replay detected',
        'WORKLOAD_IDENTITY_REPLAY',
      )
    }

    const updated = tx
      .select()
      .from(schema.workloadIdentityEnvelopes)
      .where(eq(schema.workloadIdentityEnvelopes.id, current.id))
      .get()
    if (!updated) {
      throw new WorkloadIdentityServiceError(
        'Workload identity envelope not found after consume',
        'WORKLOAD_IDENTITY_NOT_FOUND',
      )
    }
    return toEnvelopeSummary(updated)
  })

  return record
}

export async function revokeWorkloadIdentityEnvelope(
  projectId: string,
  envelopeId: string,
  reason = 'manual revoke',
): Promise<WorkloadIdentityEnvelopeSummary> {
  const normalizedProjectId = normalizeProjectId(projectId)
  const now = Date.now()
  const updated = db.transaction((tx) => {
    const current = tx
      .select()
      .from(schema.workloadIdentityEnvelopes)
      .where(
        and(
          eq(schema.workloadIdentityEnvelopes.id, envelopeId),
          eq(schema.workloadIdentityEnvelopes.projectId, normalizedProjectId),
        ),
      )
      .get()
    if (!current) {
      throw new WorkloadIdentityServiceError(
        `Workload identity envelope not found: ${envelopeId}`,
        'WORKLOAD_IDENTITY_NOT_FOUND',
      )
    }

    tx
      .update(schema.workloadIdentityEnvelopes)
      .set({
        revokedAt: now,
        updatedAt: now,
        claims: {
          ...(current.claims as unknown as Record<string, unknown>),
          revokeReason: reason,
        },
      })
      .where(eq(schema.workloadIdentityEnvelopes.id, envelopeId))
      .run()

    const revoked = tx
      .select()
      .from(schema.workloadIdentityEnvelopes)
      .where(eq(schema.workloadIdentityEnvelopes.id, envelopeId))
      .get()
    if (!revoked) {
      throw new WorkloadIdentityServiceError(
        'Workload identity envelope not found after revoke',
        'WORKLOAD_IDENTITY_NOT_FOUND',
      )
    }
    return toEnvelopeSummary(revoked)
  })

  return updated
}

function toVerificationError(reason: WorkloadIdentityVerificationReason): WorkloadIdentityServiceError {
  switch (reason) {
    case 'EXPIRED':
      return new WorkloadIdentityServiceError('Workload identity envelope expired', 'WORKLOAD_IDENTITY_EXPIRED')
    case 'INVALID_SIGNATURE':
      return new WorkloadIdentityServiceError(
        'Workload identity envelope signature mismatch',
        'WORKLOAD_IDENTITY_INVALID_SIGNATURE',
      )
    case 'PROJECT_MISMATCH':
    case 'AUDIENCE_MISMATCH':
    case 'SUBJECT_MISMATCH':
    case 'ISSUER_MISMATCH':
      return new WorkloadIdentityServiceError(
        'Workload identity envelope scope mismatch',
        'WORKLOAD_IDENTITY_MISMATCH',
      )
    case 'NOT_YET_VALID':
    case 'INVALID_ALGORITHM':
    case 'INVALID_CLAIMS':
    default:
      return new WorkloadIdentityServiceError(
        'Workload identity envelope is invalid',
        'WORKLOAD_IDENTITY_INVALID_INPUT',
      )
  }
}

function toEnvelopeSummary(row: WorkloadIdentityEnvelopeRow): WorkloadIdentityEnvelopeSummary {
  return {
    id: row.id,
    projectId: row.projectId,
    subject: row.subject,
    audience: row.audience,
    scope: row.scope ?? [],
    issuedAt: row.issuedAt,
    expiresAt: row.expiresAt,
    consumedAt: row.consumedAt ?? null,
    revokedAt: row.revokedAt ?? null,
    keyId: row.keyId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function serializeClaims(claims: WorkloadIdentityClaims): string {
  return JSON.stringify({
    version: claims.version,
    projectId: claims.projectId,
    subject: claims.subject,
    audience: claims.audience,
    scope: claims.scope,
    issuedAt: claims.issuedAt,
    expiresAt: claims.expiresAt,
    nonce: claims.nonce,
    jti: claims.jti,
    issuer: claims.issuer,
    actorType: claims.actorType ?? null,
    actorId: claims.actorId ?? null,
    conversationId: claims.conversationId ?? null,
    runId: claims.runId ?? null,
  })
}

function normalizeProjectId(projectId: string): string {
  return normalizeRequiredText(projectId, 'projectId')
}

function normalizeRequiredText(value: string, label: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    throw new WorkloadIdentityServiceError(
      `Workload identity ${label} is required`,
      'WORKLOAD_IDENTITY_INVALID_INPUT',
    )
  }
  return trimmed
}
