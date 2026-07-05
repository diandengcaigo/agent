import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  createStaffingAssignment,
  getStaffingReadiness,
  listStaffingAssignments,
  StaffingServiceError,
  updateStaffingAssignment,
} from '@/server/staffing-service'

const StaffingBaseBody = {
  roleName: z.string().min(1),
  assigneeId: z.string().min(1),
  backupAssigneeId: z.string().nullable().optional(),
  capacityPercent: z.number().int().min(1).max(100).optional(),
  handoverSummary: z.string().nullable().optional(),
  dependencyTeam: z.string().nullable().optional(),
  dependencyContract: z.string().nullable().optional(),
}

const CreateStaffingBody = z.object({
  ...StaffingBaseBody,
  status: z.enum(['OPEN', 'STAFFED', 'HANDED_OFF']).optional(),
})

const UpdateStaffingBody = z.object({
  id: z.string().min(1),
  expectedVersion: z.number().int().positive(),
  roleName: z.string().min(1).optional(),
  assigneeId: z.string().min(1).optional(),
  backupAssigneeId: z.string().nullable().optional(),
  capacityPercent: z.number().int().min(1).max(100).optional(),
  handoverSummary: z.string().nullable().optional(),
  dependencyTeam: z.string().nullable().optional(),
  dependencyContract: z.string().nullable().optional(),
  status: z.enum(['OPEN', 'STAFFED', 'HANDED_OFF']).optional(),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const [assignments, readiness] = await Promise.all([listStaffingAssignments(id), getStaffingReadiness(id)])
  return NextResponse.json({ assignments, readiness, snapshot: readiness })
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = CreateStaffingBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid staffing body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const assignment = await createStaffingAssignment(id, parsed.data)
    return NextResponse.json({ assignment }, { status: 201 })
  } catch (err) {
    if (err instanceof StaffingServiceError) {
      const status = err.code === 'STAFFING_PROJECT_NOT_FOUND' ? 404 : 400
      return NextResponse.json({ error: err.message, code: err.code }, { status })
    }
    console.error('[projects/staffing] failed to create assignment', err)
    return NextResponse.json({ error: 'Failed to create staffing assignment' }, { status: 500 })
  }
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = UpdateStaffingBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid staffing update body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const assignment = await updateStaffingAssignment(parsed.data.id, parsed.data, id)
    return NextResponse.json({ assignment })
  } catch (err) {
    if (err instanceof StaffingServiceError) {
      const status =
        err.code === 'STAFFING_NOT_FOUND'
          ? 404
          : err.code === 'STAFFING_PROJECT_NOT_FOUND'
            ? 404
            : err.code === 'STAFFING_VERSION_CONFLICT'
              ? 409
              : 400
      return NextResponse.json({ error: err.message, code: err.code }, { status })
    }
    console.error('[projects/staffing] failed to update assignment', err)
    return NextResponse.json({ error: 'Failed to update staffing assignment' }, { status: 500 })
  }
}
