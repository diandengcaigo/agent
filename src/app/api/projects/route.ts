import { NextResponse } from 'next/server'
import { z } from 'zod'

import { createProject, listProjects } from '@/server/project-service'

const CreateProjectBody = z.object({
  name: z.string().min(1).max(200),
  goal: z.string().min(1),
  primaryConversationId: z.string().nullable().optional(),
  autonomyLevel: z.number().int().min(0).max(3).optional(),
  budgetTokens: z.number().int().nonnegative().nullable().optional(),
  budgetCostMicros: z.number().int().nonnegative().nullable().optional(),
})

export async function GET(req: Request) {
  const url = new URL(req.url)
  const ownerId = req.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? undefined
  const projects = await listProjects(ownerId)
  return NextResponse.json({ projects })
}

export async function POST(req: Request) {
  const ownerId = req.headers.get('x-org-id') ?? undefined
  const raw = await req.json().catch(() => null)
  const parsed = CreateProjectBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const project = await createProject({ ...parsed.data, ownerId })
    return NextResponse.json({ project }, { status: 201 })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create project' },
      { status: 500 },
    )
  }
}
