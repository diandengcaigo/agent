import { asc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'

import { db, schema } from '@/db/client'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const rows = await db.query.taskEvents.findMany({
    where: eq(schema.taskEvents.conversationId, id),
    orderBy: [asc(schema.taskEvents.eventOrdinal)],
  })
  return NextResponse.json({ taskEvents: rows })
}
