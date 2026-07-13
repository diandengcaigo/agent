import { NextResponse } from 'next/server'
import { z } from 'zod'

import { createSimulationScenario, listSimulationScenarios } from '@/server/v8/simulation'

const CreateBody = z.object({
  organizationId: z.string().min(1),
  projectId: z.string().min(1),
  name: z.string().min(1).optional(),
  createdBy: z.string().min(1).optional(),
  seed: z.number().int().optional(),
  variables: z.array(
    z.object({
      taskId: z.string().min(1),
      delayDays: z.number().int(),
    }),
  ).optional(),
})

export async function GET(req: Request) {
  const url = new URL(req.url)
  const organizationId = req.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user'
  const scenarios = await listSimulationScenarios(organizationId)
  return NextResponse.json({ scenarios })
}

export async function POST(req: Request) {
  const raw = await req.json().catch(() => null)
  const parsed = CreateBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const scenario = await createSimulationScenario(parsed.data)
  return NextResponse.json({ scenario }, { status: 201 })
}

