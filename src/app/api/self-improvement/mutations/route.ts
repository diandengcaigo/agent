/**
 * API endpoints for prompt mutation approvals
 *
 * GET  /api/self-improvement/mutations — 列出待审批的 prompt 变异 (分页)
 * POST /api/self-improvement/mutations — 触发新的变异建议 (调用 failure-analyzer + prompt-mutator)
 */

import { eq } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { db, schema } from '@/db/client'
import { PaacApprovalServiceError } from '@/server/paac/approvals'
import { FailureAnalyzer } from '@/server/self-improvement/failure-analyzer'
import { mutationApprovalService as svc } from '@/server/self-improvement/mutation-approval-service'
import { PromptMutator } from '@/server/self-improvement/prompt-mutator'

// ─── GET ────────────────────────────────────────────────────

const ListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['REQUESTED', 'APPROVED', 'REJECTED', 'EXECUTED', 'EXPIRED', 'CANCELLED']).optional(),
})

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const parsed = ListQuery.safeParse({
    page: searchParams.get('page') ?? 1,
    pageSize: searchParams.get('pageSize') ?? 20,
    status: searchParams.get('status') ?? undefined,
  })

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid query parameters', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    const result = await svc.listPendingApprovals(
      parsed.data.page,
      parsed.data.pageSize,
      parsed.data.status,
    )
    return NextResponse.json(result)
  } catch (err) {
    console.error('[Mutations GET] Error:', err)
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

// ─── POST ───────────────────────────────────────────────────

const CreateBody = z.object({
  agentId: z.string().min(1),
  /** 可选: 手动指定要变异的 prompt。不传则从 DB 读取 agent 的 systemPrompt */
  currentPrompt: z.string().optional(),
  /** 可选: 手动覆盖风险级别 */
  riskLevel: z.enum(['low', 'medium', 'high']).optional(),
  /** 可选: 手动指定失败分析窗口大小 */
  windowSize: z.number().int().min(1).max(100).optional(),
  /** 可选: 手动指定连续失败阈值 */
  failThreshold: z.number().int().min(1).max(20).optional(),
})

export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = CreateBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid body', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  const { agentId, currentPrompt, riskLevel, windowSize, failThreshold } = parsed.data

  try {
    // 1. 获取当前 prompt
    let prompt: string
    if (currentPrompt) {
      prompt = currentPrompt
    } else {
      const agentRow = await db.query.agents.findFirst({
        where: eq(schema.agents.id, agentId),
        columns: { systemPrompt: true },
      })
      if (!agentRow) {
        return NextResponse.json({ error: `Agent not found: ${agentId}` }, { status: 404 })
      }
      prompt = agentRow.systemPrompt
    }

    // 2. 运行 FailureAnalyzer
    const analyzer = new FailureAnalyzer({ windowSize, failThreshold })
    const analysis = await analyzer.analyze(agentId, windowSize, failThreshold)

    // 3. 如果分析不推荐变异，返回分析结果但不创建审批
    if (!analysis.shouldMutate) {
      return NextResponse.json({
        suggested: false,
        analysis,
        message: '未达到变异触发条件，未创建审批请求',
      })
    }

    // 4. 运行 PromptMutator 生成变体
    const mutator = new PromptMutator()
    const mutation = await mutator.mutate(agentId, prompt, analysis)

    // 5. 提交审批
    const approval = await svc.submitForApproval(mutation, { riskLevel })

    return NextResponse.json({
      suggested: true,
      analysis: {
        reason: analysis.reason,
        stats: analysis.stats,
        errorPatterns: analysis.errorPatterns,
        primaryIssue: analysis.primaryIssue,
        suggestedFix: analysis.suggestedFix,
        consecutiveFailures: analysis.consecutiveFailures,
      },
      mutation: {
        agentId: mutation.agentId,
        strategy: mutation.strategy,
        diff: mutation.diff,
        reasoning: mutation.reasoning,
        confidence: mutation.confidence,
      },
      approval: {
        id: approval.id,
        status: approval.status,
        riskLevel: approval.riskLevel,
        createdAt: approval.createdAt,
      },
    })
  } catch (err) {
    console.error('[Mutations POST] Error:', err)
    if (err instanceof PaacApprovalServiceError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 400 })
    }
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
