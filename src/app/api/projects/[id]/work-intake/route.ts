import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  createWorkIntakeItem,
  getWorkIntakeReadiness,
  listWorkIntakeItems,
  updateWorkIntakeItem,
  WorkIntakeServiceError,
} from '@/server/work-intake-service'

const WorkIntakeBaseBody = {
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  sourceType: z.enum(['idea', 'user', 'issue', 'ops', 'approval']).optional(),
  priority: z.enum(['P0', 'P1', 'P2', 'P3']).optional(),
  cadence: z.enum(['ad-hoc', 'daily', 'weekly', 'sprint']).optional(),
  ownerId: z.string().min(1).optional(),
  notes: z.string().nullable().optional(),
}

const CreateWorkIntakeBody = z.object(WorkIntakeBaseBody)

const UpdateWorkIntakeBody = z.object({
  id: z.string().min(1),
  expectedVersion: z.number().int().positive(),
  title: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  sourceType: z.enum(['idea', 'user', 'issue', 'ops', 'approval']).optional(),
  priority: z.enum(['P0', 'P1', 'P2', 'P3']).optional(),
  cadence: z.enum(['ad-hoc', 'daily', 'weekly', 'sprint']).optional(),
  ownerId: z.string().min(1).optional(),
  notes: z.string().nullable().optional(),
  status: z.enum(['NEW', 'ACCEPTED', 'DEFERRED', 'CONVERTED']).optional(),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const [items, readiness] = await Promise.all([listWorkIntakeItems(id), getWorkIntakeReadiness(id)])
  return NextResponse.json({ items, readiness, snapshot: readiness })
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = CreateWorkIntakeBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid work intake body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const item = await createWorkIntakeItem(id, parsed.data)
    return NextResponse.json({ item }, { status: 201 })
  } catch (err) {
    if (err instanceof WorkIntakeServiceError) {
      const status = err.code === 'WORK_INTAKE_PROJECT_NOT_FOUND' ? 404 : 400
      return NextResponse.json({ error: err.message, code: err.code }, { status })
    }
    console.error('[projects/work-intake] failed to create item', err)
    return NextResponse.json({ error: 'Failed to create work intake item' }, { status: 500 })
  }
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = UpdateWorkIntakeBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid work intake update body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const item = await updateWorkIntakeItem(parsed.data.id, parsed.data, id)
    return NextResponse.json({ item })
  } catch (err) {
    if (err instanceof WorkIntakeServiceError) {
      const status =
        err.code === 'WORK_INTAKE_NOT_FOUND'
          ? 404
          : err.code === 'WORK_INTAKE_PROJECT_NOT_FOUND'
            ? 404
            : err.code === 'WORK_INTAKE_VERSION_CONFLICT'
              ? 409
              : 400
      return NextResponse.json({ error: err.message, code: err.code }, { status })
    }
    console.error('[projects/work-intake] failed to update item', err)
    return NextResponse.json({ error: 'Failed to update work intake item' }, { status: 500 })
  }
}
