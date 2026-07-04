import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { AppError } from '@/server/app-error'
import {
  getPaacWorkspaceMaintenanceSummary,
  runPaacWorkspaceMaintenance,
} from '@/server/paac-workspace-maintenance'

const QuerySchema = z.object({
  dataDir: z.string().optional(),
  dbPath: z.string().optional(),
})

const BodySchema = z.object({
  dataDir: z.string().optional(),
  dbPath: z.string().optional(),
  apply: z.boolean().optional(),
  conversationTitlePrefixes: z.array(z.string().min(1)).optional(),
  agentIdPrefixes: z.array(z.string().min(1)).optional(),
  agentNamePrefixes: z.array(z.string().min(1)).optional(),
})

export async function GET(request: NextRequest): Promise<Response> {
  const parsed = QuerySchema.safeParse({
    dataDir: request.nextUrl.searchParams.get('dataDir') ?? undefined,
    dbPath: request.nextUrl.searchParams.get('dbPath') ?? undefined,
  })
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid workspace maintenance query', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    return NextResponse.json(getPaacWorkspaceMaintenanceSummary(parsed.data))
  } catch (error) {
    return maintenanceErrorResponse(error, 'Failed to load workspace maintenance summary')
  }
}

export async function POST(request: NextRequest): Promise<Response> {
  const parsed = BodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid workspace maintenance body', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    return NextResponse.json(runPaacWorkspaceMaintenance(parsed.data))
  } catch (error) {
    return maintenanceErrorResponse(error, 'Failed to run workspace maintenance')
  }
}

function maintenanceErrorResponse(error: unknown, fallback: string): Response {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
  }
  if (error instanceof Error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ error: fallback }, { status: 500 })
}
