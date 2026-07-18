import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { McpServiceError } from '@/server/mcp-service'
import { deleteMcpServer, updateMcpServer } from '@/server/mcp-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

const PatchBody = z
  .object({
    name: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[a-zA-Z0-9_ -]+$/, '名称只能包含字母、数字、下划线、连字符和空格')
      .optional(),
    transport: z.enum(['stdio', 'sse']).optional(),
    command: z.string().nullable().optional(),
    args: z.array(z.string()).nullable().optional(),
    env: z.record(z.string(), z.string()).nullable().optional(),
    url: z.string().nullable().optional(),
    headers: z.record(z.string(), z.string()).nullable().optional(),
    authType: z.enum(['none', 'oauth_client_credentials', 'oauth_authorization_code']).optional(),
    oauthClientId: z.string().nullable().optional(),
    oauthClientSecret: z.string().nullable().optional(),
    oauthScope: z.string().nullable().optional(),
    oauthRedirectUri: z.string().nullable().optional(),
    trust: z.enum(['always', 'ask']).optional(),
    enabled: z.boolean().optional(),
    riskAcknowledged: z.boolean().optional(),
  })
  .refine((d) => d.name === undefined || d.name !== 'agenthub', {
    message: 'agenthub 是保留 MCP 命名空间',
    path: ['name'],
  })
  .strict()

/** PATCH /api/mcp-servers/[id] —— 部分更新 */
export async function PATCH(req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  const raw = await req.json().catch(() => null)
  const parsed = PatchBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid body', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    const server = await updateMcpServer(id, parsed.data)
    return NextResponse.json({ server })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      err instanceof McpServiceError && err.code === 'MCP_SERVER_NOT_FOUND'
        ? 404
        : err instanceof McpServiceError && err.code === 'MCP_SERVER_EXISTS'
          ? 409
        : err instanceof McpServiceError && err.code === 'MCP_SERVER_RISK_ACK_REQUIRED'
          ? 409
          : err instanceof McpServiceError && err.code === 'MCP_SERVER_VALIDATION'
            ? 400
            : err instanceof McpServiceError
              ? 500
              : 500
    return NextResponse.json({ error: message }, { status })
  }
}

/** DELETE /api/mcp-servers/[id] */
export async function DELETE(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  try {
    await deleteMcpServer(id)
    return NextResponse.json({ ok: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      err instanceof McpServiceError && err.code === 'MCP_SERVER_NOT_FOUND'
        ? 404
        : err instanceof McpServiceError
          ? 500
          : 500
    return NextResponse.json({ error: message }, { status })
  }
}
