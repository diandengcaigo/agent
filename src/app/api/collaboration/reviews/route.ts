/**
 * Collaboration Reviews API — V4 Beta.2
 *
 * Exposes REST endpoints for code/plan review management:
 * - POST /api/collaboration/reviews        — Submit a new review
 * - GET  /api/collaboration/reviews?projectId= — List reviews for a project
 *
 * Uses in-memory storage for MVP; production would use a database.
 */

import { NextRequest, NextResponse } from 'next/server'

// ─── Types ──────────────────────────────────────────────────────────────────

interface Review {
  id: string
  projectId: string
  title: string
  description: string
  author: string
  status: 'pending' | 'approved' | 'changes_requested' | 'closed'
  reviewers: string[]
  targetType: 'artifact' | 'plan' | 'code'
  targetId: string
  commentsCount: number
  createdAt: number
  updatedAt: number
}

interface CreateReviewInput {
  projectId: string
  title: string
  description: string
  author: string
  reviewers: string[]
  targetType: 'artifact' | 'plan' | 'code'
  targetId: string
}

// ─── In-memory store ────────────────────────────────────────────────────────

const reviews: Map<string, Review> = new Map()

// Seed a sample review
reviews.set('rev_default', {
  id: 'rev_default',
  projectId: 'proj_default',
  title: 'Review: Artifact v2 changes',
  description: 'Please review the latest artifact changes before merging.',
  author: 'agent-alpha',
  status: 'pending',
  reviewers: ['agent-beta', 'human-reviewer'],
  targetType: 'artifact',
  targetId: 'art_002',
  commentsCount: 2,
  createdAt: Date.now() - 86_400_000,
  updatedAt: Date.now() - 3600_000,
})

// ─── Helpers ────────────────────────────────────────────────────────────────

function generateId(): string {
  return `rev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

function validateCreateInput(input: unknown): CreateReviewInput {
  const obj = input as Record<string, unknown>
  if (!obj || typeof obj !== 'object') {
    throw new Error('Request body is required')
  }
  if (!obj.projectId || typeof obj.projectId !== 'string' || !obj.projectId.trim()) {
    throw new Error('Field "projectId" is required and must be a non-empty string')
  }
  if (!obj.title || typeof obj.title !== 'string' || !obj.title.trim()) {
    throw new Error('Field "title" is required and must be a non-empty string')
  }
  if (!obj.author || typeof obj.author !== 'string' || !obj.author.trim()) {
    throw new Error('Field "author" is required and must be a non-empty string')
  }
  const targetType = obj.targetType as string
  if (!targetType || !['artifact', 'plan', 'code'].includes(targetType)) {
    throw new Error('Field "targetType" must be one of: artifact, plan, code')
  }
  if (!obj.targetId || typeof obj.targetId !== 'string' || !obj.targetId.trim()) {
    throw new Error('Field "targetId" is required and must be a non-empty string')
  }
  return {
    projectId: obj.projectId.trim(),
    title: obj.title.trim(),
    description: typeof obj.description === 'string' ? obj.description.trim() : '',
    author: obj.author.trim(),
    reviewers: Array.isArray(obj.reviewers) ? obj.reviewers.filter((r): r is string => typeof r === 'string') : [],
    targetType: targetType as 'artifact' | 'plan' | 'code',
    targetId: obj.targetId.trim(),
  }
}

// ─── GET /api/collaboration/reviews ─────────────────────────────────────────

/**
 * List reviews, optionally filtered by project.
 *
 * Query parameters:
 * - projectId (optional): Filter by project ID
 * - status (optional): Filter by status (pending, approved, changes_requested, closed)
 *
 * Responses:
 * - 200: Array of reviews
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url)
  const projectId = searchParams.get('projectId')
  const statusFilter = searchParams.get('status')

  let all = Array.from(reviews.values())

  if (projectId) {
    all = all.filter((r) => r.projectId === projectId)
  }

  if (statusFilter) {
    all = all.filter((r) => r.status === statusFilter)
  }

  // Sort by most recent first
  all.sort((a, b) => b.createdAt - a.createdAt)

  return NextResponse.json({
    success: true,
    reviews: all,
    total: all.length,
  })
}

// ─── POST /api/collaboration/reviews ────────────────────────────────────────

/**
 * Submit a new review request.
 *
 * Request body (JSON):
 * ```json
 * {
 *   "projectId": "string (required)",
 *   "title": "string (required)",
 *   "description": "string (optional)",
 *   "author": "string (required)",
 *   "reviewers": ["string[] (optional)"],
 *   "targetType": "artifact | plan | code (required)",
 *   "targetId": "string (required)"
 * }
 * ```
 *
 * Responses:
 * - 201: Review created
 * - 400: Invalid input
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json()
    const input = validateCreateInput(body)

    const now = Date.now()
    const review: Review = {
      id: generateId(),
      projectId: input.projectId,
      title: input.title,
      description: input.description,
      author: input.author,
      status: 'pending',
      reviewers: input.reviewers,
      targetType: input.targetType,
      targetId: input.targetId,
      commentsCount: 0,
      createdAt: now,
      updatedAt: now,
    }

    reviews.set(review.id, review)

    return NextResponse.json(
      { success: true, review },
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
