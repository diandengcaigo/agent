import { NextResponse } from 'next/server'

import { previewExternalMcpServerTools } from '@/server/external-mcp-client'
import { getMcpServer } from '@/server/mcp-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function POST(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const server = await getMcpServer(id)
  if (!server) {
    return NextResponse.json({ error: 'MCP server not found' }, { status: 404 })
  }

  const preview = await previewExternalMcpServerTools(server)
  return NextResponse.json({ preview })
}
