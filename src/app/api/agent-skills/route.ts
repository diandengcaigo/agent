import { desc, eq } from 'drizzle-orm'
import { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db, schema } from '@/db/client'
import { statusForErrorMessage } from '@/server/api-error'
import { upsertSkill } from '@/server/skill-service'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const exportParam = searchParams.get('export')
    const idParam = searchParams.get('id')?.trim()

    if (exportParam === 'true' && idParam) {
      const skill = await db.query.agentSkills.findFirst({
        where: eq(schema.agentSkills.id, idParam),
      })
      if (!skill) {
        return NextResponse.json({ error: 'Skill not found' }, { status: 404 })
      }
      const exportData = {
        skills: [{
          name: skill.name,
          description: skill.description,
          content: skill.content,
          triggerKeywords: skill.triggerKeywords,
          tags: skill.tags,
          agentId: skill.agentId,
        }],
        overwrite: true,
      }
      const json = JSON.stringify(exportData, null, 2)
      return new NextResponse(json, {
        headers: {
          'Content-Type': 'application/json',
          'Content-Disposition': `attachment; filename="${encodeURIComponent(skill.name)}.agent-skill.json"`,
        },
      })
    }

    const skills = await db.query.agentSkills.findMany({
      orderBy: [desc(schema.agentSkills.updatedAt)],
      limit: 100,
    })
    return NextResponse.json({ skills })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[agent-skills] GET error:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

const SkillBody = z.object({
  id: z.string().min(1).optional(),
  name: z.string().min(1).max(128),
  description: z.string().max(500).default(''),
  content: z.string().min(1),
  triggerKeywords: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  agentId: z.string().min(1).nullable().optional(),
})

export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = SkillBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const skill = await upsertSkill({
      name: parsed.data.name,
      description: parsed.data.description,
      content: parsed.data.content,
      triggerKeywords: parsed.data.triggerKeywords,
      tags: parsed.data.tags,
      agentId: parsed.data.agentId ?? null,
    })
    return NextResponse.json({ skill }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[agent-skills] POST error:', message)
    return NextResponse.json({ error: message }, { status: statusForErrorMessage(message) })
  }
}

export async function PATCH(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = SkillBody.required({ id: true }).safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const skill = await upsertSkill({
      id: parsed.data.id,
      name: parsed.data.name,
      description: parsed.data.description,
      content: parsed.data.content,
      triggerKeywords: parsed.data.triggerKeywords,
      tags: parsed.data.tags,
      agentId: parsed.data.agentId ?? null,
    })
    return NextResponse.json({ skill })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[agent-skills] PATCH error:', message)
    return NextResponse.json({ error: message }, { status: statusForErrorMessage(message) })
  }
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')?.trim()
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })

  try {
    const deleted = await db
      .delete(schema.agentSkills)
      .where(eq(schema.agentSkills.id, id))
      .returning({ id: schema.agentSkills.id })
    if (deleted.length === 0) {
      return NextResponse.json({ error: `Agent skill not found: ${id}` }, { status: 404 })
    }
    return NextResponse.json({ ok: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[agent-skills] DELETE error:', message)
    return NextResponse.json({ error: message }, { status: statusForErrorMessage(message) })
  }
}
