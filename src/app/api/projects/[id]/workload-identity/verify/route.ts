import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { getProject } from '@/server/project-service'
import {
  verifyWorkloadIdentityEnvelope,
  WorkloadIdentityServiceError,
} from '@/server/workload-identity-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

const VerifyBodySchema = z.object({
  envelope: z.object({
    algorithm: z.literal('HS256'),
    keyId: z.string().trim().min(1),
    claims: z.object({
      version: z.literal(1),
      projectId: z.string().trim().min(1),
      subject: z.string().trim().min(1),
      audience: z.string().trim().min(1),
      scope: z.array(z.string().trim().min(1)),
      issuedAt: z.number().int(),
      expiresAt: z.number().int(),
      nonce: z.string().trim().min(1),
      jti: z.string().trim().min(1),
      issuer: z.string().trim().min(1),
      actorType: z.string().trim().min(1).nullable().optional(),
      actorId: z.string().trim().min(1).nullable().optional(),
      conversationId: z.string().trim().min(1).nullable().optional(),
      runId: z.string().trim().min(1).nullable().optional(),
    }),
    signature: z.string().trim().min(1),
  }),
  expectedSubject: z.string().trim().min(1).optional(),
  expectedIssuer: z.string().trim().min(1).optional(),
})

export async function POST(req: NextRequest, ctx: RouteContext) {
  const { id: projectId } = await ctx.params
  const project = await getProject(projectId)
  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 })
  }

  const parsed = VerifyBodySchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid workload identity envelope', details: parsed.error.flatten() }, { status: 400 })
  }

  try {
    const result = await verifyWorkloadIdentityEnvelope({
      projectId,
      audience: `project:${projectId}`,
      envelope: parsed.data.envelope,
      expectedSubject: parsed.data.expectedSubject,
      expectedIssuer: parsed.data.expectedIssuer,
    })

    return NextResponse.json({ ok: true, record: result }, { status: 200 })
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
            : error.code === 'WORKLOAD_IDENTITY_REVOKED'
              ? 410
              : error.code === 'WORKLOAD_IDENTITY_NOT_FOUND'
                ? 404
                : 400
    return NextResponse.json({ error: error.message, code: error.code }, { status })
  }
  const message = error instanceof Error ? error.message : 'Workload identity verify failed'
  return NextResponse.json({ error: message }, { status: 500 })
}
