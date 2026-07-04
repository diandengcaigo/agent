import { NextResponse } from 'next/server'
import { z } from 'zod'

import { getProject, ProjectServiceError, updateProject } from '@/server/project-service'

const UpdateProjectBody = z.object({
  expectedVersion: z.number().int().positive(),
  name: z.string().min(1).max(200).optional(),
  goal: z.string().min(1).optional(),
  primaryConversationId: z.string().nullable().optional(),
  autonomyLevel: z.number().int().min(0).max(3).optional(),
  budgetTokens: z.number().int().nonnegative().nullable().optional(),
  budgetCostMicros: z.number().int().nonnegative().nullable().optional(),
})

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  const project = await getProject(id)
  if (!project) return NextResponse.json({ error: 'Project not found' }, { status: 404 })
  return NextResponse.json({ project })
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  const raw = await req.json().catch(() => null)
  const parsed = UpdateProjectBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const project = await updateProject(id, parsed.data)
    return NextResponse.json({ project })
  } catch (err) {
    return projectErrorResponse(err)
  }
}

function projectErrorResponse(err: unknown) {
  const code = getProjectErrorCode(err)
  if (code) {
    const status =
      code === 'PROJECT_NOT_FOUND'
        ? 404
        : code === 'PROJECT_VERSION_CONFLICT'
          ? 409
          : code === 'PROJECT_INVALID_INPUT'
            ? 400
            : code === 'PROJECT_INVALID_TRANSITION'
              ? 409
              : 500
    return NextResponse.json({ error: getProjectErrorMessage(err), code }, { status })
  }
  return NextResponse.json({ error: 'Failed to update project' }, { status: 500 })
}

function getProjectErrorCode(err: unknown): string | null {
  return err instanceof ProjectServiceError ? err.code : null
}

function getProjectErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}
