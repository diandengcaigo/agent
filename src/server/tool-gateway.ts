import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import {
  buildToolReceipt,
  recordToolInvocationFinish,
  recordToolInvocationStart,
} from '@/server/tool-invocation-service'
import { routeToolInvocation } from '@/server/tool-router'
import type { ToolContext, ToolDef, ToolResult } from '@/server/tools/types'

export interface ToolGatewayOptions {
  resolveTool?: (toolName: string) => ToolDef | undefined
}

export async function executeToolInvocation(
  toolName: string,
  args: unknown,
  ctx: ToolContext,
  options: ToolGatewayOptions = {},
): Promise<ToolResult> {
  const routed = routeToolInvocation(toolName)
  const tool = options.resolveTool ? options.resolveTool(toolName) : routed?.tool
  const policy = routed?.policy ?? {
    riskLevel: 'low',
    approvalRequired: false,
    sideEffectClass: 'unknown',
    reasons: ['Tool risk not classified'],
  }

  const projectId = await resolveProjectId(ctx.conversationId)
  const start = await recordToolInvocationStart({
    projectId,
    conversationId: ctx.conversationId,
    runId: ctx.runId,
    agentId: ctx.agentId,
    toolName,
    riskLevel: policy.riskLevel,
    input: args,
  })

  if (!tool) {
    await recordToolInvocationFinish(start.id, {
      status: 'failed',
      receipt: buildToolReceipt(
        start,
        { ok: false, error: `Unknown tool: ${toolName}` },
        { approvalRequired: policy.approvalRequired, sideEffectClass: policy.sideEffectClass },
        'failed',
      ),
      errorJson: { code: 'UNKNOWN_TOOL', toolName },
    })
    return { ok: false, error: `Unknown tool: ${toolName}` }
  }

  const startedAt = start.startedAt
  try {
    const result = await tool.handler(args, ctx)
    await recordToolInvocationFinish(start.id, {
      status: result.ok ? 'complete' : 'failed',
      receipt: buildToolReceipt(
        start,
        result,
        {
          approvalRequired: policy.approvalRequired,
          sideEffectClass: policy.sideEffectClass,
          reasons: policy.reasons,
        },
        result.ok ? 'complete' : 'failed',
      ),
      output: result.ok ? result.value : null,
      errorJson: result.ok ? null : { message: result.error },
    })
    return result
  } catch (err) {
    const error = normalizeToolError(err)
    await recordToolInvocationFinish(start.id, {
      status: ctx.abortSignal.aborted ? 'aborted' : 'failed',
      receipt: {
        invocationId: start.id,
        toolName: start.toolName,
        status: ctx.abortSignal.aborted ? 'aborted' : 'failed',
        riskLevel: start.riskLevel,
        approvalId: start.approvalId ?? null,
        startedAt,
        finishedAt: Date.now(),
        durationMs: Date.now() - startedAt,
        inputHash: start.inputHash,
        approvalRequired: policy.approvalRequired,
        sideEffectClass: policy.sideEffectClass,
        reasons: policy.reasons,
        resultOk: false,
      },
      errorJson: error,
    })
    return { ok: false, error: error.message }
  }
}

async function resolveProjectId(conversationId: string): Promise<string | null> {
  const conversation = await db.query.conversations.findFirst({
    where: eq(schema.conversations.id, conversationId),
  })
  return conversation?.projectId ?? null
}

function normalizeToolError(err: unknown): { name: string; message: string } {
  if (err instanceof Error) {
    return { name: err.name || 'Error', message: err.message }
  }
  return { name: 'Error', message: String(err) }
}
