import { NextRequest, NextResponse } from 'next/server'

import {
  applyWorkflowMigration,
  listWorkflowMigrations,
  prepareWorkflowMigration,
} from '@/server/workflow-migration-service'
import { AppError } from '@/server/app-error'
import { z } from 'zod'

const PrepareBody = z.object({
  sourceRunId: z.string().trim().min(1),
  targetWorkflowName: z.string().trim().min(1),
  targetAgentId: z.string().trim().min(1).nullable().optional(),
  strategy: z.enum(['hot_swap', 'rollback', 'canary']).optional(),
  reason: z.string().trim().min(1),
})

const ApplyBody = z.object({
  targetRunId: z.string().trim().min(1),
})

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: conversationId } = await params
    const migrations = await listWorkflowMigrations(conversationId)
    return NextResponse.json({ conversationId, migrations })
  } catch (err) {
    return workflowMigrationErrorResponse(err, 'Failed to list workflow migrations')
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const body = await req.json().catch(() => null)
    const prepareParsed = PrepareBody.safeParse(body)
    if (!prepareParsed.success) {
      return NextResponse.json(
        { error: 'Invalid workflow migration payload', issues: prepareParsed.error.issues },
        { status: 400 },
      )
    }

    const { id: conversationId } = await params
    const migration = await prepareWorkflowMigration({
      conversationId,
      ...prepareParsed.data,
    })

    const applyParsed = ApplyBody.safeParse(body)
    if (!applyParsed.success || !applyParsed.data.targetRunId) {
      return NextResponse.json({ migration }, { status: 201 })
    }

    const applied = await applyWorkflowMigration(migration.id, {
      targetRunId: applyParsed.data.targetRunId,
    })
    return NextResponse.json(applied)
  } catch (err) {
    return workflowMigrationErrorResponse(err, 'Failed to apply workflow migration')
  }
}

function workflowMigrationErrorResponse(err: unknown, fallback: string) {
  if (err instanceof AppError) {
    return NextResponse.json({ error: err.message, code: err.code }, { status: err.status })
  }
  if (err instanceof Error) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
  return NextResponse.json({ error: fallback }, { status: 500 })
}
