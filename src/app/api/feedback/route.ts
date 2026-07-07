import { NextResponse } from 'next/server'

import {
  collectAnonymousMetrics,
  submitFeedback,
} from '@/server/feedback-service'
import { z } from 'zod'

const SubmitFeedbackSchema = z.object({
  type: z.enum(['bug', 'feature', 'improvement', 'other']),
  description: z.string().min(1, 'Description is required'),
  logs: z.string().nullable().optional(),
  screenshot: z.string().nullable().optional(),
})

/**
 * POST /api/feedback — 提交反馈
 *
 * Body:
 *   { type: FeedbackType, description: string, logs?: string|null, screenshot?: string|null }
 * Returns:
 *   { id, type, description, status, createdAt }
 */
export async function POST(req: Request) {
  try {
    const body = await req.json()
    const parsed = SubmitFeedbackSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid feedback data', issues: parsed.error.issues },
        { status: 400 },
      )
    }

    const result = await submitFeedback({
      type: parsed.data.type,
      description: parsed.data.description,
      logs: parsed.data.logs ?? null,
      screenshot: parsed.data.screenshot ?? null,
    })

    return NextResponse.json({ feedback: result }, { status: 201 })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to submit feedback' },
      { status: 500 },
    )
  }
}

/**
 * GET /api/feedback/metrics — 获取匿名使用指标
 *
 * Returns:
 *   { totalRuns, successRate, avgApprovalWaitTimeMs, recoveryCount,
 *     totalApprovals, pendingApprovals, activeProjects, activeWorkers, collectedAt }
 */
export async function GET(req: Request) {
  const url = new URL(req.url)

  // /api/feedback/metrics 路由
  if (url.pathname.endsWith('/metrics')) {
    try {
      const metrics = await collectAnonymousMetrics()
      return NextResponse.json({ metrics })
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Failed to collect metrics' },
        { status: 500 },
      )
    }
  }

  // 根路径 /api/feedback — 返回信息
  return NextResponse.json({
    service: 'feedback',
    version: 'v1',
    endpoints: {
      POST: '/api/feedback — submit feedback',
      GET: '/api/feedback/metrics — get anonymous metrics',
    },
  })
}
