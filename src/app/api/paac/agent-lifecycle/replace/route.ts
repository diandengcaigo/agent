import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { statusForErrorMessage } from '@/server/api-error'
import { replaceAgentLifecycleSubject } from '@/server/agent-lifecycle-service'

const ReplaceBody = z.object({
  subjectId: z.string().min(1).max(120),
  replacementName: z.string().min(1).max(120),
  actorId: z.string().min(1).max(120),
  reason: z.string().max(500).optional(),
  replacementOwnerId: z.string().min(1).max(120).optional(),
  activateReplacement: z.boolean().optional(),
  stateTransferBundle: z.record(z.string(), z.unknown()).optional(),
})

export async function POST(req: NextRequest) {
  const parsed = ReplaceBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const replacement = await replaceAgentLifecycleSubject(parsed.data)
    return NextResponse.json({ replacement })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: statusForErrorMessage(message) })
  }
}
