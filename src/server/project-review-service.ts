import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ArtifactProvenanceRow, ProjectApprovalRow, ProjectTaskRow, ReviewResultRow } from '@/db/schema'
import { appendProjectEvent } from '@/server/paac-event-service'
import { approveReview, rejectReview, requestRetry } from '@/server/review-result-service'
import { ReviewQueueItemSchema, type ReviewQueueItem } from '@/shared/roadmap-domain-contracts'

export type ProjectReviewDecision = 'approved' | 'rejected' | 'needs_evidence'

export interface ResolveProjectReviewInput {
  decision: ProjectReviewDecision
  reviewerId: string
  comments?: string | null
}

export async function listProjectReviewQueue(projectId: string): Promise<ReviewQueueItem[]> {
  const [reviews, tasks, approvals, provenance] = await Promise.all([
    db.query.reviewResults.findMany({
      where: eq(schema.reviewResults.projectId, projectId),
      orderBy: [desc(schema.reviewResults.createdAt)],
    }),
    db.query.projectTasks.findMany({
      where: eq(schema.projectTasks.projectId, projectId),
    }),
    db.query.projectApprovals.findMany({
      where: eq(schema.projectApprovals.projectId, projectId),
      orderBy: [desc(schema.projectApprovals.createdAt)],
    }),
    db.query.artifactProvenance.findMany({
      where: eq(schema.artifactProvenance.projectId, projectId),
      orderBy: [desc(schema.artifactProvenance.createdAt)],
    }),
  ])

  return reviews.map((review) =>
    toReviewQueueItem({
      review,
      task: tasks.find((task) => task.id === review.taskId) ?? null,
      approvals: approvals.filter((approval) => approval.taskId === review.taskId),
      provenance: provenance.filter((row) => row.taskId === review.taskId),
    }),
  )
}

export async function resolveProjectReview(
  projectId: string,
  reviewId: string,
  input: ResolveProjectReviewInput,
): Promise<ReviewQueueItem> {
  const current = await db.query.reviewResults.findFirst({
    where: eq(schema.reviewResults.id, reviewId),
  })
  if (!current || current.projectId !== projectId) {
    throw new ProjectReviewServiceError('Review not found', 'REVIEW_NOT_FOUND')
  }

  const reviewerId = input.reviewerId.trim()
  if (!reviewerId) throw new ProjectReviewServiceError('reviewerId is required', 'REVIEW_INVALID_INPUT')

  const resolved =
    input.decision === 'approved'
      ? await approveReview(reviewId, reviewerId)
      : input.decision === 'rejected'
        ? await rejectReview(reviewId, reviewerId)
        : await requestRetry(reviewId, reviewerId)

  await appendProjectEvent({
    projectId,
    taskId: resolved.taskId,
    type: 'task.review_resolved',
    actorType: 'user',
    actorId: reviewerId,
    idempotencyKey: `task.review_resolved:${reviewId}:${resolved.status}:${resolved.decidedAt ?? Date.now()}`,
    payload: {
      taskId: resolved.taskId,
      type: 'task.review_resolved',
      patch: {
        review: {
          taskId: resolved.taskId,
          decision: input.decision,
          reviewerId,
          requiredEvidence: input.decision === 'needs_evidence' ? ['Additional execution or test evidence'] : [],
          testResultArtifactIds: resolved.testResultArtifactId ? [resolved.testResultArtifactId] : [],
          comments: input.comments?.trim() || null,
          createdAt: resolved.decidedAt ?? Date.now(),
        },
      },
      evidence: resolved.testResultArtifactId
        ? [{ kind: 'artifact', id: resolved.testResultArtifactId, label: 'Review test result' }]
        : [],
    },
  })

  const [task, approvals, provenance] = await Promise.all([
    db.query.projectTasks.findFirst({ where: eq(schema.projectTasks.id, resolved.taskId) }),
    db.query.projectApprovals.findMany({ where: eq(schema.projectApprovals.projectId, projectId) }),
    db.query.artifactProvenance.findMany({ where: eq(schema.artifactProvenance.projectId, projectId) }),
  ])

  return toReviewQueueItem({
    review: resolved,
    task: task ?? null,
    approvals: approvals.filter((approval) => approval.taskId === resolved.taskId),
    provenance: provenance.filter((row) => row.taskId === resolved.taskId),
  })
}

export class ProjectReviewServiceError extends Error {
  constructor(
    message: string,
    public readonly code: 'REVIEW_NOT_FOUND' | 'REVIEW_INVALID_INPUT',
  ) {
    super(message)
    this.name = 'ProjectReviewServiceError'
  }
}

function toReviewQueueItem(input: {
  review: ReviewResultRow
  task: ProjectTaskRow | null
  approvals: ProjectApprovalRow[]
  provenance: ArtifactProvenanceRow[]
}): ReviewQueueItem {
  const changedFiles = parseStringArray(input.review.changedFilesJson)
  const artifactIds = mergeIds([
    ...input.provenance.map((row) => row.artifactId),
    ...(input.review.testResultArtifactId ? [input.review.testResultArtifactId] : []),
  ])
  const pendingApprovalIds = input.approvals
    .filter((approval) => approval.status === 'REQUESTED')
    .map((approval) => approval.id)

  return ReviewQueueItemSchema.parse({
    id: input.review.id,
    projectId: input.review.projectId,
    taskId: input.review.taskId,
    taskTitle: input.task?.title ?? input.review.taskId,
    taskStatus: input.task?.status ?? 'REVIEW_REQUIRED',
    status: input.review.status,
    risk: input.review.riskNotes ? 'medium' : 'low',
    changedFiles,
    diffSummary: input.review.diffSummary ?? null,
    riskNotes: input.review.riskNotes ?? null,
    testResultArtifactId: input.review.testResultArtifactId ?? null,
    artifactIds,
    pendingApprovalIds,
    evidence: [
      ...artifactIds.map((id) => ({ kind: 'artifact' as const, id })),
      ...pendingApprovalIds.map((id) => ({ kind: 'approval' as const, id })),
      ...(input.review.runId ? [{ kind: 'run' as const, id: input.review.runId }] : []),
    ],
    createdAt: input.review.createdAt,
    decidedAt: input.review.decidedAt ?? null,
    decidedBy: input.review.decidedBy ?? null,
  })
}

function parseStringArray(value: string): string[] {
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

function mergeIds(ids: string[]): string[] {
  return [...new Set(ids)]
}
