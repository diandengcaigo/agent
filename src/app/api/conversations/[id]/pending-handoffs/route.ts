import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'

import { db, schema } from '@/db/client'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const rows = await db.query.pendingHandoffs.findMany({
    where: and(eq(schema.pendingHandoffs.conversationId, id), eq(schema.pendingHandoffs.status, 'pending')),
  })
  return NextResponse.json({ pendingHandoffs: rows })
}
