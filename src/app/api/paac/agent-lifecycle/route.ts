import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import {
  createAgentLifecycleSubject,
  getAgentLifecycleSummary,
  transitionAgentLifecycleSubject,
} from '@/server/agent-lifecycle-service'
import { statusForErrorMessage } from '@/server/api-error'

const SubjectType = z.enum(['definition', 'version', 'instance', 'team'])
const Status = z.enum(['draft', 'active', 'draining', 'terminated', 'retired'])

const CreateBody = z.object({
  subjectType: SubjectType,
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  ownerId: z.string().min(1).max(120),
  parentId: z.string().min(1).max(120).nullable().optional(),
  status: Status.optional(),
  stateTransferBundle: z.record(z.string(), z.unknown()).optional(),
})

const TransitionBody = z.object({
  subjectId: z.string().min(1).max(120),
  nextStatus: Status,
  actorId: z.string().min(1).max(120),
  reason: z.string().max(500).optional(),
  stateTransferBundle: z.record(z.string(), z.unknown()).optional(),
})

export async function GET(req: NextRequest) {
  const subjectType = req.nextUrl.searchParams.get('subjectType')
  const parsedType = subjectType ? SubjectType.safeParse(subjectType) : null
  if (subjectType && !parsedType?.success) {
    return NextResponse.json({ error: 'Invalid subjectType' }, { status: 400 })
  }

  const summary = await getAgentLifecycleSummary(parsedType?.success ? parsedType.data : undefined)
  return NextResponse.json(summary)
}

export async function POST(req: NextRequest) {
  const parsed = CreateBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const subject = await createAgentLifecycleSubject(parsed.data)
    return NextResponse.json({ subject }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: statusForErrorMessage(message) })
  }
}

export async function PATCH(req: NextRequest) {
  const parsed = TransitionBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const subject = await transitionAgentLifecycleSubject(parsed.data)
    return NextResponse.json({ subject })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: statusForErrorMessage(message) })
  }
}
