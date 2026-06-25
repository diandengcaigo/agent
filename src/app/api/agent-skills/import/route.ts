import { eq } from 'drizzle-orm'
import { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db, schema } from '@/db/client'
import { BUILTIN_SKILLS } from '@/db/builtin-agent-skills'
import { upsertSkill } from '@/server/skill-service'

const SkillImport = z.object({
  name: z.string().min(1).max(128),
  content: z.string().min(1),
  description: z.string().max(500).default(''),
  triggerKeywords: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  agentId: z.string().min(1).nullable().optional(),
})

const ImportBody = z.object({
  skills: z.array(SkillImport).min(1).max(50),
  overwrite: z.boolean().default(false),
})

type ImportResult = {
  name: string
  status: 'created' | 'skipped' | 'overwritten'
}

export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = ImportBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const builtinNames = new Set(BUILTIN_SKILLS.map((s) => s.name))
  const results: ImportResult[] = []
  let created = 0
  let skipped = 0
  let overwritten = 0

  try {
    for (const skill of parsed.data.skills) {
      // Skip builtin skills
      if (builtinNames.has(skill.name)) {
        results.push({ name: skill.name, status: 'skipped' })
        skipped++
        continue
      }

      // Check if a non-builtin skill with the same name exists
      const existing = await db.query.agentSkills.findFirst({
        where: eq(schema.agentSkills.name, skill.name),
      })

      if (existing) {
        if (parsed.data.overwrite) {
          await upsertSkill({
            id: existing.id,
            name: skill.name,
            description: skill.description,
            content: skill.content,
            triggerKeywords: skill.triggerKeywords,
            tags: skill.tags,
            agentId: skill.agentId ?? null,
          })
          results.push({ name: skill.name, status: 'overwritten' })
          overwritten++
        } else {
          results.push({ name: skill.name, status: 'skipped' })
          skipped++
        }
      } else {
        await upsertSkill({
          name: skill.name,
          description: skill.description,
          content: skill.content,
          triggerKeywords: skill.triggerKeywords,
          tags: skill.tags,
          agentId: skill.agentId ?? null,
        })
        results.push({ name: skill.name, status: 'created' })
        created++
      }
    }

    const statusCode = created > 0 ? 201 : 200
    return NextResponse.json(
      {
        results,
        summary: { created, skipped, overwritten },
      },
      { status: statusCode },
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[agent-skills] import error:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
