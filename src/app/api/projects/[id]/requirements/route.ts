import { NextResponse } from 'next/server'

import { getAuthoritySummary } from '@/server/authority-service'
import { getEvidenceAcquisitionPlan } from '@/server/evidence-planner-service'
import { getLeadershipSummary } from '@/server/leadership-service'
import { getProject } from '@/server/project-service'
import { getProjectReadiness } from '@/server/readiness-service'
import { getTeamCharterReadiness } from '@/server/team-charter-service'
import { getTeamDomainSummary } from '@/server/team-domain-service'
import { getWorkIntakeReadiness } from '@/server/work-intake-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  try {
    const project = await getProject(id)

    if (!project) {
      return NextResponse.json({ error: `Project not found: ${id}` }, { status: 404 })
    }

    const [
      readiness,
      teamCharterReadiness,
      workIntakeReadiness,
      teamDomainSummary,
      leadershipSummary,
      authoritySummary,
      evidencePlan,
    ] = await Promise.all([
      getProjectReadiness(id),
      getTeamCharterReadiness(id),
      getWorkIntakeReadiness(id),
      getTeamDomainSummary(id),
      getLeadershipSummary(id),
      getAuthoritySummary(id),
      getEvidenceAcquisitionPlan(id),
    ])

    const snapshot = {
      project,
      readiness,
      teamCharterReadiness,
      workIntakeReadiness,
      teamDomainSummary,
      leadershipSummary,
      authoritySummary,
      evidencePlan,
    }

    return NextResponse.json({ ...snapshot, snapshot })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const status = /Project not found/i.test(message) ? 404 : 500
    return NextResponse.json({ error: message }, { status })
  }
}
