/**
 * Collaboration Review Comments API — V4 Beta.2
 *
 * Exposes REST endpoints for review comments:
 * - GET  /api/collaboration/reviews/:reviewId/comments  — List comments on a review
 * - POST /api/collaboration/reviews/:reviewId/comments  — Add a comment to a review
 *
 * Uses in-memory storage for MVP; production would use a database.
 */

import { NextRequest, NextResponse } from 'next/server'

// ─── Types ──────────────────────────────────────────────────────────────────

interface ReviewComment {
  id: string
  reviewId: string
  author: string
  content: string
  resolved: boolean
  createdAt: number
  updatedAt: number
}

interface CreateCommentInput {
  author: string
  content: string
}

// ─── In-memory store ────────────────────────────────────────────────────────

const comments: Map<string, ReviewComment[]> = new Map()

// Seed a sample comment for the default review
comments.set('rev_default', [
  {
    id: 'cmt_001',
    reviewId: 'rev_default',
    author: 'agent-beta',
    content: 'Looks good overall. One suggestion: consider adding error handling for the edge case when the file does not exist.',
    resolved: false,
    createdAt: Date.now() - 86_400_000 + 3600_000,
    updatedAt: Date.now() - 86_400_000 + 3600_000,
  },
  {
    id: 'cmt_002',
    reviewId: 'rev_default',
    author: 'human-reviewer',
    content: 'Agreed. Also, the naming convention could be more consistent with the rest of the codebase.',
    resolved: false,
    createdAt: Date.now() - 3600_000,
    updatedAt: Date.now() - 3600_000,
  },
])

// ─── Helpers ────────────────────────────────────────────────────────────────

function generateId(): string {
  return `cmt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

function validateCommentInput(input: unknown): CreateCommentInput {
  const obj = input as Record<string, unknown>
  if (!obj || typeof obj !== 'object') {
    throw new Error('Request body is required')
  }
  if (!obj.author || typeof obj.author !== 'string' || !obj.author.trim()) {
    throw new Error('Field "author" is required and must be a non-empty string')
  }
  if (!obj.content || typeof obj.content !== 'string' || !obj.content.trim()) {
    throw new Error('Field "content" is required and must be a non-empty string')
  }
  return {
    author: obj.author.trim(),
    content: obj.content.trim(),
  }
}

// ─── GET /api/collaboration/reviews/[reviewId]/comments ─────────────────────

/**
 * List all comments on a review.
 *
 * Path parameters:
 * - reviewId: The review ID
 *
 * Query parameters:
 * - resolved (optional): 'true' to return only resolved comments, 'false' for unresolved only
 *
 * Responses:
 * - 200: Array of comments
 * - 404: Review not found
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ reviewId: string }> },
): Promise<NextResponse> {
  const { reviewId } = await params
  const { searchParams } = new URL(request.url)
  const resolvedFilter = searchParams.get('resolved')

  const reviewComments = comments.get(reviewId)

  if (reviewComments === undefined) {
    return NextResponse.json(
      { success: false, error: `Review "${reviewId}" not found` },
      { status: 404 },
    )
  }

  let filtered = reviewComments

  if (resolvedFilter === 'true') {
    filtered = filtered.filter((c) => c.resolved)
  } else if (resolvedFilter === 'false') {
    filtered = filtered.filter((c) => !c.resolved)
  }

  // Sort by oldest first
  filtered.sort((a, b) => a.createdAt - b.createdAt)

  return NextResponse.json({
    success: true,
    comments: filtered,
    total: filtered.length,
  })
}

// ─── POST /api/collaboration/reviews/[reviewId]/comments ────────────────────

/**
 * Add a comment to a review.
 *
 * Path parameters:
 * - reviewId: The review ID
 *
 * Request body (JSON):
 * ```json
 * {
 *   "author": "string (required)",
 *   "content": "string (required)"
 * }
 * ```
 *
 * Responses:
 * - 201: Comment added
 * - 400: Invalid input
 * - 404: Review not found
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ reviewId: string }> },
): Promise<NextResponse> {
  const { reviewId } = await params

  if (!comments.has(reviewId)) {
    return NextResponse.json(
      { success: false, error: `Review "${reviewId}" not found` },
      { status: 404 },
    )
  }

  try {
    const body = await request.json()
    const input = validateCommentInput(body)

    const now = Date.now()
    const comment: ReviewComment = {
      id: generateId(),
      reviewId,
      author: input.author,
      content: input.content,
      resolved: false,
      createdAt: now,
      updatedAt: now,
    }

    const reviewComments = comments.get(reviewId)!
    reviewComments.push(comment)

    return NextResponse.json(
      { success: true, comment },
      { status: 201 },
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json(
      { success: false, error: message },
      { status: 400 },
    )
  }
}
