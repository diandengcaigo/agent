import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { db, schema } from '@/db/client'
import { eq } from 'drizzle-orm'
import {
  registerMcpServer,
  discoverTools,
  executeTool,
  getMcpToolRisk,
} from '@/server/mcp-gateway-service'

/** GET /api/mcp/servers —— 返回所有 MCP server 列表 */
export async function GET() {
  const servers = await db.query.mcpServers.findMany({
    orderBy: (t, { desc }) => [desc(t.createdAt)],
  })
  return NextResponse.json({ servers })
}

const RegisterBody = z.object({
  name: z.string().min(1).max(64),
  transport: z.enum(['stdio', 'sse']),
  config: z.record(z.string(), z.string()).default({}),
})

/** POST /api/mcp/servers —— 注册新的 MCP server */
export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = RegisterBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid body', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    const server = await registerMcpServer(
      parsed.data.name,
      parsed.data.transport,
      parsed.data.config,
    )
    return NextResponse.json({ server }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

/** PUT /api/mcp/servers —— 更新 MCP server */
export async function PUT(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = z
    .object({
      id: z.string(),
      name: z.string().min(1).max(64).optional(),
      transport: z.enum(['stdio', 'sse']).optional(),
      enabled: z.boolean().optional(),
    })
    .safeParse(raw)

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid body', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    const updates: Record<string, unknown> = {}
    if (parsed.data.name !== undefined) updates.name = parsed.data.name
    if (parsed.data.transport !== undefined) updates.transport = parsed.data.transport
    if (parsed.data.enabled !== undefined) updates.enabled = parsed.data.enabled

    await db.update(schema.mcpServers).set(updates).where(eq(schema.mcpServers.id, parsed.data.id))

    const server = await db.query.mcpServers.findFirst({
      where: eq(schema.mcpServers.id, parsed.data.id),
    })
    return NextResponse.json({ server })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

/** DELETE /api/mcp/servers —— 删除 MCP server */
export async function DELETE(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = z.object({ id: z.string() }).safeParse(raw)

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid body, expected { id }' },
      { status: 400 },
    )
  }

  try {
    await db.delete(schema.mcpServers).where(eq(schema.mcpServers.id, parsed.data.id))
    return NextResponse.json({ deleted: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
