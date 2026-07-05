import { desc } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ReviewCycleRow } from '@/db/schema'
import { createReviewCycle } from './review-service'

export interface PaacReviewConsoleCycle {
  id: string
  revieweeAgentId: string
  reviewerAgentId: string | null
  conversationId: string
  trigger: ReviewCycleRow['trigger']
  status: ReviewCycleRow['status']
  feedback: string | null
  createdAt: number
  completedAt: number | null
}

export interface PaacReviewConsoleSummary {
  reviewCycleCount: number
  openReviewCycleCount: number
  completedReviewCycleCount: number
  rejectedReviewCycleCount: number
  pendingReviewCycleCount: number
  latestReviewCycleId: string | null
  cycles: PaacReviewConsoleCycle[]
  status: 'warn'
  current: string
  controls: string[]
  evidence: string[]
}

export async function getPaacReviewConsoleSummary(): Promise<PaacReviewConsoleSummary> {
  const cycles = await db.query.reviewCycles.findMany({
    orderBy: [desc(schema.reviewCycles.createdAt)],
    limit: 50,
  })
  const reviewCycles = cycles.map((cycle) => ({
    id: cycle.id,
    revieweeAgentId: cycle.revieweeAgentId,
    reviewerAgentId: cycle.reviewerAgentId,
    conversationId: cycle.conversationId,
    trigger: cycle.trigger,
    status: cycle.status,
    feedback: cycle.feedback,
    createdAt: cycle.createdAt,
    completedAt: cycle.completedAt,
  }))

  const openReviewCycleCount = reviewCycles.filter((cycle) => cycle.status !== 'completed' && cycle.status !== 'rejected').length
  const completedReviewCycleCount = reviewCycles.filter((cycle) => cycle.status === 'completed').length
  const rejectedReviewCycleCount = reviewCycles.filter((cycle) => cycle.status === 'rejected').length
  const pendingReviewCycleCount = reviewCycles.filter((cycle) => cycle.status === 'pending').length

  return {
    reviewCycleCount: reviewCycles.length,
    openReviewCycleCount,
    completedReviewCycleCount,
    rejectedReviewCycleCount,
    pendingReviewCycleCount,
    latestReviewCycleId: reviewCycles[0]?.id ?? null,
    cycles: reviewCycles,
    status: 'warn',
    current: 'PAAC review console now surfaces the existing review-cycle lifecycle as a control-plane entrypoint.',
    controls: [
      'Create a review cycle from the PAAC control surface when a run needs review.',
      'Use the existing resolve route to approve or reject a completed review.',
      'Keep open review cycles visible until the control decision closes them.',
    ],
    evidence: [
      'src/server/review-service.ts',
      'src/app/api/review-cycles/route.ts',
      'src/app/api/review-cycles/[id]/route.ts',
      'src/app/api/review-cycles/[id]/resolve/route.ts',
    ],
  }
}

export async function createPaacReviewCycle(input: {
  revieweeAgentId: string
  conversationId: string
  trigger?: 'auto' | 'manual'
  reviewPrompt?: string
}) {
  return createReviewCycle(input)
}
