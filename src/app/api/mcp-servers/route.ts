import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { McpServiceError } from '@/server/mcp-service'
import {
  createMcpServer,
  listMcpServers,
} from '@/server/mcp-service'

/** GET /api/mcp-servers —— 返回所有 MCP server */
export async function GET() {
  const servers = await listMcpServers()
  return NextResponse.json({ servers })
}

const CreateBody = z
  .object({
    name: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[a-zA-Z0-9_ -]+$/, '名称只能包含字母、数字、下划线、连字符和空格'),
    transport: z.enum(['stdio', 'sse']),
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
  .refine((d) => d.name !== 'agenthub', {
    message: 'agenthub 是保留 MCP 命名空间',
    path: ['name'],
  })
  .refine(
    (d) => d.transport !== 'stdio' || (d.command && d.command.trim()),
    { message: 'stdio 模式必须填写 command', path: ['command'] },
  )
  .refine((d) => d.transport !== 'sse' || (d.url && d.url.trim()), {
    message: 'SSE 模式必须填写 url',
    path: ['url'],
  })

/** POST /api/mcp-servers —— 创建新的 MCP server */
export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = CreateBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid body', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    const server = await createMcpServer({
      name: parsed.data.name,
      transport: parsed.data.transport,
      command: parsed.data.command,
      args: parsed.data.args,
      env: parsed.data.env,
      url: parsed.data.url,
      headers: parsed.data.headers,
      authType: parsed.data.authType,
      oauthClientId: parsed.data.oauthClientId,
      oauthClientSecret: parsed.data.oauthClientSecret,
      oauthScope: parsed.data.oauthScope,
      oauthRedirectUri: parsed.data.oauthRedirectUri,
      trust: parsed.data.trust,
      enabled: parsed.data.enabled,
      riskAcknowledged: parsed.data.riskAcknowledged,
    })
    return NextResponse.json({ server }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      err instanceof McpServiceError && err.code === 'MCP_SERVER_EXISTS'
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
