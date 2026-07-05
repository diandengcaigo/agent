import { NextResponse } from 'next/server'

import { getEvidenceAcquisitionPlan } from '@/server/evidence-planner-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const snapshot = await getEvidenceAcquisitionPlan(id)
  return NextResponse.json({ ...snapshot, snapshot })
}
