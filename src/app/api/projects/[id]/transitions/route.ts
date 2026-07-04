import { NextResponse } from 'next/server'
import { z } from 'zod'

import { ProjectServiceError, transitionProject } from '@/server/project-service'

const ProjectStatusSchema = z.enum([
  'DRAFT',
  'DISCOVERY',
  'PLANNING',
  'EXECUTING',
  'VERIFYING',
  'AWAITING_APPROVAL',
  'DEPLOYING',
  'COMPLETED',
  'PAUSED',
  'FAILED',
  'TERMINATED',
])

const TransitionBody = z.object({
  expectedVersion: z.number().int().positive(),
  status: ProjectStatusSchema,
  reason: z.string().nullable().optional(),
})

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  const raw = await req.json().catch(() => null)
  const parsed = TransitionBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const project = await transitionProject(id, parsed.data)
    return NextResponse.json({ project })
  } catch (err) {
    if (err instanceof ProjectServiceError) {
      const status =
        err.code === 'PROJECT_NOT_FOUND'
          ? 404
          : err.code === 'PROJECT_VERSION_CONFLICT'
            ? 409
            : err.code === 'PROJECT_INVALID_INPUT'
              ? 400
              : 500
      return NextResponse.json({ error: err.message, code: err.code }, { status })
    }
    return NextResponse.json({ error: 'Failed to transition project' }, { status: 500 })
  }
}
