import { and, desc, eq, like, or } from 'drizzle-orm'
import { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db, schema } from '@/db/client'
import { statusForErrorMessage } from '@/server/api-error'
import { upsertMemory } from '@/server/project-memory-service'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const projectId = searchParams.get('projectId')?.trim()
    const query = searchParams.get('q')?.trim()
    const type = searchParams.get('type')?.trim()
    const conditions = [
      projectId ? eq(schema.projectMemories.projectId, projectId) : null,
      type && ['fact','decision','lesson','convention'].includes(type)
        ? eq(schema.projectMemories.type, type as 'fact' | 'decision' | 'lesson' | 'convention')
        : null,
      query
        ? or(
            like(schema.projectMemories.content, `%${query}%`),
            like(schema.projectMemories.sourceSessionId, `%${query}%`),
          )
        : null,
    ].filter((condition) => condition !== null)

    const memories = await db.query.projectMemories.findMany({
      where: conditions.length > 0 ? and(...conditions) : undefined,
      orderBy: [desc(schema.projectMemories.updatedAt)],
      limit: 100,
    })
    return NextResponse.json({ memories })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[project-memories] GET error:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

const MemoryBody = z.object({
  id: z.string().min(1).optional(),
  projectId: z.string().min(1),
  type: z.enum(['fact', 'decision', 'lesson', 'convention']),
  content: z.string().min(1),
  source: z.enum(['agent', 'user', 'retro']),
  sourceSessionId: z.string().optional(),
})

export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = MemoryBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const memory = await upsertMemory(parsed.data)
    return NextResponse.json({ memory }, { status: parsed.data.id ? 200 : 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[project-memories] POST error:', message)
    return NextResponse.json({ error: message }, { status: statusForErrorMessage(message) })
  }
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')?.trim()
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 })
  }

  try {
    const deleted = await db
      .delete(schema.projectMemories)
      .where(eq(schema.projectMemories.id, id))
      .returning({ id: schema.projectMemories.id })
    if (deleted.length === 0) {
      return NextResponse.json({ error: `Project memory not found: ${id}` }, { status: 404 })
    }
    return NextResponse.json({ ok: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[project-memories] DELETE error:', message)
    return NextResponse.json({ error: message }, { status: statusForErrorMessage(message) })
  }
}
