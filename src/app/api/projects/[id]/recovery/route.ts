import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  createProjectCheckpoint,
  getProjectRecoverySnapshot,
  listProjectRecoveryCheckpoints,
  listProjectRecoveryDecisions,
  releaseExpiredProjectTaskLeases,
  requeueFailedProjectTasks,
  ProjectRecoveryServiceError,
} from '@/server/project-recovery-service'

export const runtime = 'nodejs'

const ActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('checkpoint'),
    label: z.string().min(1),
    summary: z.string().optional().nullable(),
    createdBy: z.string().min(1),
  }),
  z.object({
    action: z.literal('release-expired-leases'),
    actorId: z.string().min(1),
    reason: z.string().optional().nullable(),
  }),
  z.object({
    action: z.literal('requeue-failed-tasks'),
    actorId: z.string().min(1),
    reason: z.string().optional().nullable(),
  }),
])

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const [snapshot, checkpoints, decisions] = await Promise.all([
    getProjectRecoverySnapshot(id),
    listProjectRecoveryCheckpoints(id),
    listProjectRecoveryDecisions(id),
  ])

  return NextResponse.json({
    snapshot,
    checkpoints,
    decisions,
  })
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const body = ActionSchema.safeParse(await req.json().catch(() => null))
  if (!body.success) {
    return NextResponse.json({ error: 'Invalid recovery body', issues: body.error.issues }, { status: 400 })
  }

  try {
    switch (body.data.action) {
      case 'checkpoint': {
        const checkpoint = await createProjectCheckpoint({
          projectId: id,
          label: body.data.label,
          summary: body.data.summary ?? null,
          createdBy: body.data.createdBy,
        })
        return NextResponse.json({ checkpoint }, { status: 201 })
      }
      case 'release-expired-leases': {
        const result = await releaseExpiredProjectTaskLeases({
          projectId: id,
          actorId: body.data.actorId,
          reason: body.data.reason ?? null,
        })
        return NextResponse.json(result)
      }
      case 'requeue-failed-tasks': {
        const result = await requeueFailedProjectTasks({
          projectId: id,
          actorId: body.data.actorId,
          reason: body.data.reason ?? null,
        })
        return NextResponse.json(result)
      }
    }
  } catch (err) {
    const code = err instanceof ProjectRecoveryServiceError ? err.code : null
    if (code) {
      const status =
        code === 'PROJECT_RECOVERY_NOT_FOUND'
          ? 404
          : code === 'PROJECT_RECOVERY_INVALID_INPUT'
            ? 400
            : code === 'PROJECT_RECOVERY_VERSION_CONFLICT'
              ? 409
              : 500
      return NextResponse.json({ error: getMessage(err), code }, { status })
    }
    return NextResponse.json({ error: 'Failed to process recovery action' }, { status: 500 })
  }
}

function getMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}
