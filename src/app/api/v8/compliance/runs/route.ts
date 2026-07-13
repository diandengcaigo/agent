import { NextResponse } from 'next/server'
import { z } from 'zod'

import { createComplianceRun, listComplianceRuns } from '@/server/v8/compliance'

import { requireComplianceEnabled, resolveComplianceContext, requireNonViewer } from '../_shared'

const CreateRunBody = z.object({
  organizationId: z.string().min(1).optional(),
  projectId: z.string().min(1).nullable().optional(),
  policyPackId: z.string().min(1).optional(),
  createdBy: z.string().min(1).optional(),
})

export async function GET(req: Request) {
  const disabled = requireComplianceEnabled()
  if (disabled) return disabled

  const { organizationId } = resolveComplianceContext(req)
  return NextResponse.json({ runs: listComplianceRuns(organizationId) })
}

export async function POST(req: Request) {
  const disabled = requireComplianceEnabled()
  if (disabled) return disabled

  const { role } = resolveComplianceContext(req)
  const forbidden = requireNonViewer(role)
  if (forbidden) return forbidden

  const raw = await req.json().catch(() => null)
  const parsed = CreateRunBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const run = await createComplianceRun({
      organizationId: parsed.data.organizationId,
      projectId: parsed.data.projectId,
      policyPackId: parsed.data.policyPackId,
      createdBy: parsed.data.createdBy,
    })

    return NextResponse.json({ run }, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (message.includes('Policy pack not found')) {
      return NextResponse.json({ error: message }, { status: 404 })
    }
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
