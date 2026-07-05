import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  createTeamCharter,
  getTeamCharterReadiness,
  TeamCharterServiceError,
  updateTeamCharter,
} from '@/server/team-charter-service'

const CapabilityCoverageSchema = z.object({
  capability: z.string().min(1),
  required: z.boolean().default(true),
  ownerAgentId: z.string().min(1).nullable().optional(),
  notes: z.string().nullable().optional(),
})

const TeamCharterBody = z.object({
  teamName: z.string().min(1).max(200),
  mission: z.string().min(1),
  outcomeContract: z.string().min(1),
  ownerId: z.string().min(1),
  authoritySummary: z.string().min(1),
  exitCriteria: z.array(z.string().min(1)).optional(),
  capabilityCoverage: z.array(CapabilityCoverageSchema).optional(),
})

const UpdateTeamCharterBody = TeamCharterBody.extend({
  expectedVersion: z.number().int().positive(),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const snapshot = await getTeamCharterReadiness(id)
  return NextResponse.json({ ...snapshot, snapshot })
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = TeamCharterBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid team charter body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const teamCharter = await createTeamCharter(id, parsed.data)
    return NextResponse.json({ teamCharter }, { status: 201 })
  } catch (err) {
    return teamCharterErrorResponse(err)
  }
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = UpdateTeamCharterBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid team charter body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const teamCharter = await updateTeamCharter(id, parsed.data)
    return NextResponse.json({ teamCharter })
  } catch (err) {
    return teamCharterErrorResponse(err)
  }
}

function teamCharterErrorResponse(err: unknown) {
  if (err instanceof TeamCharterServiceError) {
    const status =
      err.code === 'TEAM_CHARTER_NOT_FOUND' ? 404 :
      err.code === 'TEAM_CHARTER_PROJECT_NOT_FOUND' ? 404 :
      err.code === 'TEAM_CHARTER_VERSION_CONFLICT' ? 409 :
      400
    return NextResponse.json({ error: err.message, code: err.code }, { status })
  }
  return NextResponse.json({ error: 'Failed to update team charter' }, { status: 500 })
}
