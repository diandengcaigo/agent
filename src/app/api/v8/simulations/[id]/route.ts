import { NextResponse } from 'next/server'
import { z } from 'zod'

import { getSimulationScenario, setSimulationVariables } from '@/server/v8/simulation'

const UpdateBody = z.object({
  organizationId: z.string().min(1),
  variables: z.array(
    z.object({
      taskId: z.string().min(1),
      delayDays: z.number().int(),
    }),
  ),
})

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const url = new URL(req.url)
  const organizationId = req.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user'
  const { id } = await params
  const scenario = await getSimulationScenario(id, organizationId)
  if (!scenario) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return NextResponse.json({ scenario })
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const raw = await req.json().catch(() => null)
  const parsed = UpdateBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const { id } = await params
  const scenario = await setSimulationVariables(id, parsed.data.organizationId, parsed.data.variables)
  if (!scenario) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return NextResponse.json({ scenario })
}

