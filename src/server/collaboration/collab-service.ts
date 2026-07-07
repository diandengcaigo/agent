/**
 * CollabService — V4 POC-6 Collaborative Workspace.
 *
 * Manages review runs, comments, reviewer assignments,
 * and review resolution within a project workspace.
 *
 * POC 阶段使用内存存储，后续可替换为 DB 持久化。
 */
import { newId } from '@/server/ids'

// ─── Types ──────────────────────────────────────────────────

export type ReviewStatus = 'pending' | 'in_progress' | 'completed' | 'rejected'

export type ReviewDecision = 'approve' | 'reject' | 'request_changes'

export interface ReviewRun {
  id: string
  projectId: string
  taskId: string
  status: ReviewStatus
  reviewers: string[]
  createdBy: string
  createdAt: number
  completedAt: number | null
  decision: ReviewDecision | null
  summary: string | null
}

export interface ReviewComment {
  id: string
  reviewId: string
  userId: string
  content: string
  parentId: string | null
  createdAt: number
  updatedAt: number
}

export interface CreateReviewRunInput {
  projectId: string
  taskId: string
  createdBy: string
  reviewers?: string[]
}

export interface AddCommentInput {
  reviewId: string
  userId: string
  content: string
  parentId?: string
}

// ─── Error ──────────────────────────────────────────────────

export class CollabServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'REVIEW_NOT_FOUND'
      | 'REVIEW_COMMENT_NOT_FOUND'
      | 'REVIEW_ALREADY_RESOLVED'
      | 'REVIEW_INVALID_DECISION'
      | 'REVIEWER_ALREADY_ASSIGNED'
      | 'REVIEW_NOT_PENDING',
  ) {
    super(message)
    this.name = 'CollabServiceError'
  }
}

// ─── CollabService ──────────────────────────────────────────

export class CollabService {
  private reviews: Map<string, ReviewRun> = new Map()
  private comments: Map<string, ReviewComment> = new Map()

  /**
   * 创建审阅运行。
   * 创建一个新的审阅，可选地分配初始审阅人。
   */
  createReviewRun(input: CreateReviewRunInput): ReviewRun {
    const review: ReviewRun = {
      id: newId('review'),
      projectId: input.projectId,
      taskId: input.taskId,
      status: 'pending',
      reviewers: input.reviewers ?? [],
      createdBy: input.createdBy,
      createdAt: Date.now(),
      completedAt: null,
      decision: null,
      summary: null,
    }

    this.reviews.set(review.id, review)
    return review
  }

  /**
   * 为指定审阅添加评论。
   * 支持回复评论（通过 parentId 实现线程化）。
   */
  addComment(input: AddCommentInput): ReviewComment {
    const review = this.reviews.get(input.reviewId)
    if (!review) {
      throw new CollabServiceError(
        `Review "${input.reviewId}" not found`,
        'REVIEW_NOT_FOUND',
      )
    }

    if (input.parentId && !this.comments.has(input.parentId)) {
      throw new CollabServiceError(
        `Parent comment "${input.parentId}" not found`,
        'REVIEW_COMMENT_NOT_FOUND',
      )
    }

    const comment: ReviewComment = {
      id: newId('comment'),
      reviewId: input.reviewId,
      userId: input.userId,
      content: input.content,
      parentId: input.parentId ?? null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }

    this.comments.set(comment.id, comment)
    return comment
  }

  /**
   * 分配审阅人。
   * 将用户添加为指定审阅的审阅人。
   */
  assignReviewer(reviewId: string, userId: string): ReviewRun {
    const review = this.reviews.get(reviewId)
    if (!review) {
      throw new CollabServiceError(
        `Review "${reviewId}" not found`,
        'REVIEW_NOT_FOUND',
      )
    }

    if (review.reviewers.includes(userId)) {
      throw new CollabServiceError(
        `User "${userId}" is already a reviewer`,
        'REVIEWER_ALREADY_ASSIGNED',
      )
    }

    review.reviewers.push(userId)
    this.reviews.set(reviewId, review)
    return review
  }

  /**
   * 完成审阅并记录决策。
   * decision: 'approve' | 'reject' | 'request_changes'
   */
  resolveReview(
    reviewId: string,
    decision: ReviewDecision,
    summary?: string,
  ): ReviewRun {
    const review = this.reviews.get(reviewId)
    if (!review) {
      throw new CollabServiceError(
        `Review "${reviewId}" not found`,
        'REVIEW_NOT_FOUND',
      )
    }

    if (review.status === 'completed' || review.status === 'rejected') {
      throw new CollabServiceError(
        `Review "${reviewId}" is already resolved (status: ${review.status})`,
        'REVIEW_ALREADY_RESOLVED',
      )
    }

    if (!['approve', 'reject', 'request_changes'].includes(decision)) {
      throw new CollabServiceError(
        `Invalid decision "${decision}"`,
        'REVIEW_INVALID_DECISION',
      )
    }

    const newStatus: ReviewStatus = decision === 'reject' ? 'rejected' : 'completed'

    review.status = newStatus
    review.decision = decision
    review.summary = summary ?? null
    review.completedAt = Date.now()

    this.reviews.set(reviewId, review)
    return review
  }

  /**
   * 获取项目的所有审阅列表。
   * 支持按状态过滤。
   */
  listReviews(projectId: string, options?: { status?: ReviewStatus }): ReviewRun[] {
    return Array.from(this.reviews.values())
      .filter((r) => {
        if (r.projectId !== projectId) return false
        if (options?.status && r.status !== options.status) return false
        return true
      })
      .sort((a, b) => b.createdAt - a.createdAt)
  }

  /**
   * 获取单个审阅详情。
   */
  getReview(reviewId: string): ReviewRun {
    const review = this.reviews.get(reviewId)
    if (!review) {
      throw new CollabServiceError(
        `Review "${reviewId}" not found`,
        'REVIEW_NOT_FOUND',
      )
    }
    return review
  }

  /**
   * 获取审阅的所有评论。
   */
  getComments(reviewId: string): ReviewComment[] {
    if (!this.reviews.has(reviewId)) {
      throw new CollabServiceError(
        `Review "${reviewId}" not found`,
        'REVIEW_NOT_FOUND',
      )
    }

    return Array.from(this.comments.values())
      .filter((c) => c.reviewId === reviewId)
      .sort((a, b) => a.createdAt - b.createdAt)
  }

  /**
   * 获取用户参与的所有审阅。
   */
  getMyReviews(userId: string): ReviewRun[] {
    return Array.from(this.reviews.values())
      .filter((r) => r.reviewers.includes(userId) || r.createdBy === userId)
      .sort((a, b) => b.createdAt - a.createdAt)
  }

  /**
   * 清除所有数据（测试用）。
   */
  clear(): void {
    this.reviews.clear()
    this.comments.clear()
  }
}

// ─── Singleton ──────────────────────────────────────────────

/** 全局单例 CollabService。 */
export const collabService = new CollabService()
