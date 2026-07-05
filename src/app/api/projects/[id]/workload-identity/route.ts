import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { getProject } from '@/server/project-service'
import { issueWorkloadIdentityEnvelope, WorkloadIdentityServiceError } from '@/server/workload-identity-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

const IssueBodySchema = z.object({
  subject: z.string().trim().min(1).max(256),
  scope: z.array(z.string().trim().min(1).max(128)).default([]),
  ttlMs: z.number().int().positive().max(30 * 60_000).optional(),
  issuer: z.string().trim().min(1).max(128).optional(),
  actorType: z.string().trim().min(1).max(64).nullable().optional(),
  actorId: z.string().trim().min(1).max(128).nullable().optional(),
  conversationId: z.string().trim().min(1).max(128).nullable().optional(),
  runId: z.string().trim().min(1).max(128).nullable().optional(),
})

export async function POST(req: NextRequest, ctx: RouteContext) {
  const { id: projectId } = await ctx.params
  const project = await getProject(projectId)
  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 })
  }

  const parsed = IssueBodySchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid workload identity payload', details: parsed.error.flatten() }, { status: 400 })
  }

  try {
    const result = await issueWorkloadIdentityEnvelope({
      projectId,
      audience: `project:${projectId}`,
      subject: parsed.data.subject,
      scope: parsed.data.scope,
      ttlMs: parsed.data.ttlMs,
      issuer: parsed.data.issuer,
      actorType: parsed.data.actorType ?? null,
      actorId: parsed.data.actorId ?? null,
      conversationId: parsed.data.conversationId ?? null,
      runId: parsed.data.runId ?? null,
    })

    return NextResponse.json(
      {
        ok: true,
        envelope: result.envelope,
        record: result.record,
      },
      { status: 201 },
    )
  } catch (error) {
    return toErrorResponse(error)
  }
}

async function readJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json()
  } catch {
    return null
  }
}

function toErrorResponse(error: unknown): NextResponse {
  if (error instanceof WorkloadIdentityServiceError) {
    const status =
      error.code === 'WORKLOAD_IDENTITY_PROJECT_NOT_FOUND'
        ? 404
        : error.code === 'WORKLOAD_IDENTITY_EXPIRED'
          ? 410
          : error.code === 'WORKLOAD_IDENTITY_REPLAY'
            ? 409
            : 400
    return NextResponse.json({ error: error.message, code: error.code }, { status })
  }
  const message = error instanceof Error ? error.message : 'Workload identity issue failed'
  return NextResponse.json({ error: message }, { status: 500 })
}
