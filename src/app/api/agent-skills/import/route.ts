import { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { z } from 'zod'

import { db, schema } from '@/db/client'
import { buildSkillBundleGovernance } from '@/server/capability-import-governance'
import { upsertSkillOn } from '@/server/skill-service'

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
  sourceType: z.enum(['registry', 'external']).default('registry'),
  sourceRef: z.string().min(1).max(256).optional(),
  sourceVersion: z.string().min(1).max(128).optional(),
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

  const url = new URL(req.url)
  const organizationId = req.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user'
  const role = normalizeRole(req.headers.get('x-org-role') ?? url.searchParams.get('role'))
  const governance = buildSkillBundleGovernance({
    targetOrganizationId: organizationId,
    targetRole: role,
    skills: parsed.data.skills,
    sourceType: parsed.data.sourceType,
    sourceRef: parsed.data.sourceRef,
    sourceVersion: parsed.data.sourceVersion,
    allowExternalSources: false,
  })

  if (!governance.permissionSummary.canMutate) {
    return NextResponse.json(
      { error: governance.permissionSummary.message, governance },
      { status: 403 },
    )
  }
  if (governance.compatibility.status === 'FAIL') {
    return NextResponse.json(
      { error: 'Capability import review failed', governance },
      { status: 400 },
    )
  }

  if (parsed.data.sourceType === 'external') {
    return NextResponse.json(
      { error: 'External capability sources are blocked by default', governance },
      { status: 400 },
    )
  }

  try {
    const outcome = db.transaction((tx) => {
      const results: ImportResult[] = []
      let created = 0
      let skipped = 0
      let overwritten = 0

      for (const skill of parsed.data.skills) {
        const existing = tx.select().from(schema.agentSkills).where(eq(schema.agentSkills.name, skill.name)).get()

        if (existing) {
          if (parsed.data.overwrite) {
            upsertSkillOn(tx, {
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
          upsertSkillOn(tx, {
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

      return {
        results,
        summary: { created, skipped, overwritten },
        statusCode: created > 0 ? 201 : 200,
      }
    })

    return NextResponse.json(
      {
        results: outcome.results,
        summary: outcome.summary,
        governance,
      },
      { status: outcome.statusCode },
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[agent-skills] import error:', message)
    return NextResponse.json({ error: message, governance }, { status: 500 })
  }
}

function normalizeRole(value: string | null): 'viewer' | 'member' | 'admin' | 'owner' {
  if (value === 'viewer' || value === 'member' || value === 'admin' || value === 'owner') return value
  return 'member'
}
