import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { statusForErrorMessage } from '@/server/api-error'
import { instantiateTeamTemplate, listTeamTemplates } from '@/server/team-template-registry'

const InstantiateBody = z.object({
  templateId: z.string().min(1).max(120),
  teamName: z.string().min(1).max(120),
  ownerId: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  parentId: z.string().min(1).max(120).nullable().optional(),
})

export async function GET() {
  return NextResponse.json({ templates: listTeamTemplates() })
}

export async function POST(req: NextRequest) {
  const parsed = InstantiateBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const result = await instantiateTeamTemplate(parsed.data)
    return NextResponse.json(result, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: statusForErrorMessage(message) })
  }
}
