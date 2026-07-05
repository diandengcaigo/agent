import { and, desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { newReviewResultId } from '@/server/ids'
import { recordAuditEvent } from '@/server/audit-service'

// ─── Types ──────────────────────────────────────────────────

export interface CreateReviewInput {
  projectId: string
  taskId: string
  runId?: string
  workspaceId?: string
  branchName?: string
  commitSha?: string
  changedFiles?: string[]
  diffSummary?: string
  testResultArtifactId?: string
  riskNotes?: string
}

// ─── Error ──────────────────────────────────────────────────

export class ReviewResultServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'REVIEW_NOT_FOUND'
      | 'REVIEW_ALREADY_DECIDED'
      | 'REVIEW_INVALID_STATUS',
  ) {
    super(message)
    this.name = 'ReviewResultServiceError'
  }
}

// ─── CRUD ──────────────────────────────────────────────────

export async function createReview(input: CreateReviewInput) {
  const now = Date.now()
  const id = newReviewResultId()

  const review = {
    id,
    projectId: input.projectId,
    taskId: input.taskId,
    runId: input.runId ?? null,
    workspaceId: input.workspaceId ?? null,
    branchName: input.branchName ?? null,
    commitSha: input.commitSha ?? null,
    changedFilesJson: JSON.stringify(input.changedFiles ?? []),
    diffSummary: input.diffSummary ?? null,
    testResultArtifactId: input.testResultArtifactId ?? null,
    riskNotes: input.riskNotes ?? null,
    status: 'pending' as const,
    createdAt: now,
    decidedAt: null,
    decidedBy: null,
  }

  await db.insert(schema.reviewResults).values(review)

  return db
    .select()
    .from(schema.reviewResults)
    .where(eq(schema.reviewResults.id, id))
    .get()
}

export async function getReview(id: string) {
  const review = db
    .select()
    .from(schema.reviewResults)
    .where(eq(schema.reviewResults.id, id))
    .get()

  if (!review) {
    throw new ReviewResultServiceError(`Review not found: ${id}`, 'REVIEW_NOT_FOUND')
  }

  return review
}

export async function listReviews(projectId?: string) {
  if (projectId) {
    return db
      .select()
      .from(schema.reviewResults)
      .where(eq(schema.reviewResults.projectId, projectId))
      .orderBy(desc(schema.reviewResults.createdAt))
      .all()
  }

  return db
    .select()
    .from(schema.reviewResults)
    .orderBy(desc(schema.reviewResults.createdAt))
    .all()
}

// ─── Status transitions ────────────────────────────────────

async function updateReviewStatus(
  id: string,
  newStatus: 'approved' | 'rejected' | 'retry_requested',
  decidedBy: string,
) {
  const review = await getReview(id)

  if (review.status !== 'pending') {
    throw new ReviewResultServiceError(
      `Review ${id} is already ${review.status}, cannot ${newStatus}`,
      'REVIEW_ALREADY_DECIDED',
    )
  }

  const now = Date.now()

  await db
    .update(schema.reviewResults)
    .set({
      status: newStatus,
      decidedAt: now,
      decidedBy,
    })
    .where(eq(schema.reviewResults.id, id))
    .run()

  // Fire-and-forget audit event
  const auditAction = newStatus === 'approved' ? 'approved' : newStatus === 'rejected' ? 'rejected' : 'updated'
  recordAuditEvent({
    projectId: review.projectId,
    entityType: 'review',
    entityId: id,
    action: auditAction,
    actorId: decidedBy,
    metadata: {
      previousStatus: review.status,
      newStatus,
      taskId: review.taskId,
    },
  }).catch(() => {})

  return getReview(id)
}

export async function approveReview(id: string, by: string) {
  return updateReviewStatus(id, 'approved', by)
}

export async function rejectReview(id: string, by: string) {
  return updateReviewStatus(id, 'rejected', by)
}

export async function requestRetry(id: string, by: string) {
  const review = await getReview(id)

  if (review.status !== 'pending') {
    throw new ReviewResultServiceError(
      `Review ${id} is already ${review.status}, cannot request retry`,
      'REVIEW_ALREADY_DECIDED',
    )
  }

  const now = Date.now()

  await db
    .update(schema.reviewResults)
    .set({
      status: 'retry_requested',
      decidedAt: now,
      decidedBy: by,
    })
    .where(eq(schema.reviewResults.id, id))
    .run()

  return getReview(id)
}

export async function mergeReview(id: string, by: string) {
  const review = await getReview(id)

  if (review.status === 'merged') {
    return review
  }

  if (review.status !== 'approved') {
    throw new ReviewResultServiceError(
      `Review ${id} is ${review.status}, only approved reviews can be merged`,
      'REVIEW_INVALID_STATUS',
    )
  }

  const now = Date.now()

  await db
    .update(schema.reviewResults)
    .set({
      status: 'merged',
      decidedAt: now,
      decidedBy: by,
    })
    .where(eq(schema.reviewResults.id, id))
    .run()

  return getReview(id)
}
