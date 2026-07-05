import { NextRequest, NextResponse } from 'next/server'

import {
  createGoalIntent,
  detectGoalDrift,
  getGoalGraph,
  recordGoalDrift,
  rewriteGoalIntent,
} from '@/server/goal-ledger-service'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: projectId } = await params
  const snapshot = await getGoalGraph(projectId)
  return NextResponse.json({ ...snapshot, snapshot })
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: projectId } = await params
  const body = (await req.json().catch(() => null)) as
    | null
    | {
        title?: string
        description?: string
        kind?: 'objective' | 'constraint' | 'milestone' | 'policy' | 'hypothesis'
        parentGoalId?: string | null
        expectedProjectStatus?: string | null
        expectedSignals?: string[]
        evidence?: string[]
        driftType?: 'status_mismatch' | 'goal_change' | 'scope_shift' | 'missing_evidence' | 'manual_rewrite'
        severity?: 'low' | 'medium' | 'high'
        observedProjectStatus?: string | null
        expected?: Record<string, unknown>
        observed?: Record<string, unknown>
        reason?: string
        suggestedRewrite?: string | null
      }

  if (body?.driftType) {
    if (!body.expected || !body.observed || !body.reason?.trim()) {
      return NextResponse.json(
        { error: 'driftType requires expected, observed, and reason' },
        { status: 400 },
      )
    }
    return NextResponse.json(
      await recordGoalDrift(projectId, {
        driftType: body.driftType,
        severity: body.severity ?? 'low',
        expectedProjectStatus: body.expectedProjectStatus ?? null,
        observedProjectStatus: body.observedProjectStatus ?? null,
        expected: body.expected,
        observed: body.observed,
        reason: body.reason,
        suggestedRewrite: body.suggestedRewrite ?? null,
      }),
    )
  }

  if (!body?.title?.trim() || !body.description?.trim()) {
    return NextResponse.json({ error: 'title and description are required' }, { status: 400 })
  }

  return NextResponse.json(
    await createGoalIntent(projectId, {
      title: body.title,
      description: body.description,
      kind: body.kind,
      parentGoalId: body.parentGoalId ?? null,
      expectedProjectStatus: body.expectedProjectStatus ?? null,
      expectedSignals: body.expectedSignals ?? [],
      evidence: body.evidence ?? [],
    }),
  )
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: projectId } = await params
  const body = (await req.json().catch(() => null)) as null | {
    goalId?: string
    title?: string
    description?: string
    kind?: 'objective' | 'constraint' | 'milestone' | 'policy' | 'hypothesis'
    expectedProjectStatus?: string | null
    expectedSignals?: string[]
    evidence?: string[]
    reason?: string
  }
  if (!body?.goalId?.trim() || !body.reason?.trim()) {
    return NextResponse.json({ error: 'goalId and reason are required' }, { status: 400 })
  }

  const rewritten = await rewriteGoalIntent(body.goalId, {
    title: body.title,
    description: body.description,
    kind: body.kind,
    expectedProjectStatus: body.expectedProjectStatus ?? null,
    expectedSignals: body.expectedSignals ?? [],
    evidence: body.evidence ?? [],
    reason: body.reason,
  }, projectId)

  const summary = await detectGoalDrift(projectId)
  return NextResponse.json({ rewritten, summary })
}
